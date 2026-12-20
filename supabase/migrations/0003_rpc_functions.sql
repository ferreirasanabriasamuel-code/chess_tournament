-- ===========================================================================
-- Chess Tournament — Migración 0003: funciones RPC
-- ===========================================================================
-- Sustituyen la lógica transaccional de las antiguas API Routes de Next.js.
-- Todas comprueban el rol EN EL SERVIDOR (is_admin()); ninguna confía en que
-- el navegador oculte botones.
--
--   Uso desde el panel (rol authenticated, con sesión Supabase Auth):
--     import_game(payload)          → importar PGN validado (atómico)
--     replace_game_pgn(id, payload) → sustituir/reprocesar PGN (atómico)
--     set_move_classification(...)  → corrección manual de una media-jugada
--     enqueue_analysis(game_id)     → crear trabajo de análisis (idempotente)
--     purge_demo()                  → eliminar datos de demostración
--     log_login_attempt(...)        → auditoría de login (con acelerador)
--
--   Uso exclusivo del worker de GitHub Actions (conexión como propietario):
--     claim_analysis_job()          → reclamar trabajo (atómico, SKIP LOCKED)
--     requeue_stale_analysis_jobs() → recuperar trabajos interrumpidos
--
-- Los payloads los construye el navegador con el MISMO parser PGN que antes
-- corría en el servidor (src/lib/pgn/parser.ts, puro JS + chess.js); la base
-- revalida hashes, unicidades y claves foráneas antes de escribir: si algo
-- falla, no queda NINGÚN registro a medias.
-- ===========================================================================

-- --------------------------------------------------------------------------
-- import_game(p jsonb) → jsonb
-- --------------------------------------------------------------------------
-- p = {
--   "game": { white, black, whiteElo?, blackElo?, event?, site?, date?,
--             sortDate?, round?, result, eco?, openingName?, pgnOriginal,
--             pgnHash, moves, headers, plyCount, hasEvals,
--             divisionId?, tournamentId?, isDemo },
--   "notableMoves": [ { ply, moveNumber, color, san, classification,
--                        comment?, evalText?, fenBefore, fenAfter } ],
--   "encounterId"?: int,
--   "isFinal"?: bool
-- }
-- Devuelve { ok:true, id, jobId, analysisTotal } | { ok:false, duplicate?…, error }
create or replace function public.import_game(p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  g          jsonb := p->'game';
  notable    jsonb := coalesce(p->'notableMoves', '[]'::jsonb);
  v_div      int;  v_tour int;  v_enc int;
  v_game_id  int;  v_job_id int;
  v_dup_id   int;
  v_hash     text := g->>'pgnHash';
begin
  if not public.is_admin() then
    raise exception 'No autorizado: se requiere rol de administrador.';
  end if;

  -- Validaciones esenciales (el navegador ya validó el PGN; aquí se revalida)
  if v_hash is null or v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'pgnHash no válido: debe ser el sha256 hexadecimal del PGN normalizado.';
  end if;
  if coalesce(g->>'plyCount', '0')::int < 1 then
    raise exception 'La partida no contiene media-jugadas.';
  end if;
  if g->>'result' not in ('1-0', '0-1', '1/2-1/2', '*') then
    raise exception 'Resultado no válido: %', g->>'result';
  end if;
  if coalesce(length(g->>'moves'), 0) = 0 or coalesce(length(g->>'pgnOriginal'), 0) = 0 then
    raise exception 'Faltan los datos de jugadas o el PGN original.';
  end if;

  -- Anti-duplicados: el hash normalizado es único; nunca se sobrescribe.
  select id into v_dup_id from "Game" where "pgnHash" = v_hash;
  if v_dup_id is not null then
    return jsonb_build_object('ok', false, 'duplicate', true,
      'error', 'Esta partida ya existe en la base de datos.');
  end if;

  -- Claves foráneas: validar ANTES de escribir nada.
  if g ? 'divisionId' and jsonb_typeof(g->'divisionId') = 'number' then
    select id into v_div from "Division" where id = (g->>'divisionId')::int;
    if v_div is null then raise exception 'La división indicada no existe.'; end if;
  end if;
  if g ? 'tournamentId' and jsonb_typeof(g->'tournamentId') = 'number' then
    select id into v_tour from "Tournament" where id = (g->>'tournamentId')::int;
    if v_tour is null then raise exception 'El torneo indicado no existe.'; end if;
  end if;
  if p ? 'encounterId' and jsonb_typeof(p->'encounterId') = 'number' then
    select id into v_enc from "Encounter" where id = (p->'encounterId')::int;
    if v_enc is null then raise exception 'El enfrentamiento indicado no existe.'; end if;
  end if;
  if coalesce((p->>'isFinal')::boolean, false) and v_tour is null then
    raise exception 'Para marcar la partida como final, indica su torneo.';
  end if;

  -- Inserción atómica: partida + jugadas destacadas + enlaces + trabajo.
  insert into "Game" (
    "white", "black", "whiteElo", "blackElo", "event", "site", "date",
    "sortDate", "round", "result", "eco", "openingName", "pgnOriginal",
    "pgnHash", "moves", "headers", "plyCount", "hasEvals",
    "analysisStatus", "divisionId", "tournamentId", "isDemo", "updatedAt"
  ) values (
    g->>'white', g->>'black',
    nullif(g->>'whiteElo',''), nullif(g->>'blackElo',''),
    nullif(g->>'event',''), nullif(g->>'site',''), nullif(g->>'date',''),
    nullif(g->>'sortDate',''), nullif(g->>'round',''), g->>'result',
    nullif(g->>'eco',''), nullif(g->>'openingName',''), g->>'pgnOriginal',
    v_hash, g->>'moves', g->>'headers', (g->>'plyCount')::int,
    coalesce((g->>'hasEvals')::boolean, false),
    'pending',   -- parseada, aún NO analizada: el pipeline del worker la actualiza
    v_div, v_tour, coalesce((g->>'isDemo')::boolean, false), now()
  ) returning id into v_game_id;

  if jsonb_array_length(notable) > 0 then
    insert into "NotableMove" (
      "gameId", "ply", "moveNumber", "color", "san", "classification",
      "comment", "evalText", "fenBefore", "fenAfter"
    )
    select v_game_id,
           r.ply, r."moveNumber", r.color, r.san, r.classification,
           r.comment, r."evalText", r."fenBefore", r."fenAfter"
    from jsonb_to_recordset(notable) as r(
           "ply" int, "moveNumber" int, "color" text, "san" text,
           "classification" text, "comment" text, "evalText" text,
           "fenBefore" text, "fenAfter" text);
  end if;

  if v_enc is not null then
    update "Encounter" set "gameId" = v_game_id, "updatedAt" = now()
    where id = v_enc;
  end if;

  if coalesce((p->>'isFinal')::boolean, false) then
    update "Tournament" set "finalGameId" = v_game_id, "updatedAt" = now()
    where id = v_tour;
  end if;

  -- Trabajo de análisis pendiente para el worker de GitHub Actions.
  insert into "AnalysisJob" ("gameId", "status", "total", "updatedAt")
  values (v_game_id, 'pending', (g->>'plyCount')::int + 1, now())
  returning id into v_job_id;

  return jsonb_build_object('ok', true, 'id', v_game_id, 'jobId', v_job_id,
                            'analysisTotal', (g->>'plyCount')::int + 1);
end;
$$;

-- --------------------------------------------------------------------------
-- replace_game_pgn(game_id int, p jsonb) → jsonb
-- --------------------------------------------------------------------------
-- Sustituye el PGN de una partida existente (el navegador ya re-parseó y
-- conservó las clasificaciones manuales que coinciden por ply+SAN). Reinicia
-- las columnas de análisis y crea un nuevo trabajo. Si hay un análisis en
-- curso, se niega: hay que cancelarlo y esperar a que termine.
create or replace function public.replace_game_pgn(game_id int, p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  g          jsonb := p->'game';
  notable    jsonb := coalesce(p->'notableMoves', '[]'::jsonb);
  v_hash     text := g->>'pgnHash';
  v_dup_id   int;
  v_active   int;
  v_job_id   int;
begin
  if not public.is_admin() then
    raise exception 'No autorizado: se requiere rol de administrador.';
  end if;

  if not exists (select 1 from "Game" where id = game_id) then
    raise exception 'Partida no encontrada.';
  end if;
  if v_hash is null or v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'pgnHash no válido.';
  end if;
  if coalesce((g->>'plyCount')::int, 0) < 1 then
    raise exception 'El PGN no contiene media-jugadas.';
  end if;

  select id into v_active from "AnalysisJob"
   where "gameId" = game_id and status in ('pending', 'running');
  if v_active is not null then
    return jsonb_build_object('ok', false,
      'error', 'Hay un análisis en curso para esta partida. Cancélalo y espera a que termine antes de sustituir el PGN.');
  end if;

  select id into v_dup_id from "Game" where "pgnHash" = v_hash and id <> game_id;
  if v_dup_id is not null then
    return jsonb_build_object('ok', false, 'duplicate', true,
      'error', 'El PGN sustituido duplica otra partida existente.');
  end if;

  update "Game" set
    "white"       = g->>'white',
    "black"       = g->>'black',
    "whiteElo"    = nullif(g->>'whiteElo',''),
    "blackElo"    = nullif(g->>'blackElo',''),
    "event"       = nullif(g->>'event',''),
    "site"        = nullif(g->>'site',''),
    "date"        = nullif(g->>'date',''),
    "sortDate"    = nullif(g->>'sortDate',''),
    "round"       = nullif(g->>'round',''),
    "result"      = g->>'result',
    "eco"         = nullif(g->>'eco',''),
    "openingName" = nullif(g->>'openingName',''),
    "pgnOriginal" = g->>'pgnOriginal',
    "pgnHash"     = v_hash,
    "moves"       = g->>'moves',
    "headers"     = g->>'headers',
    "plyCount"    = (g->>'plyCount')::int,
    "hasEvals"    = coalesce((g->>'hasEvals')::boolean, false),
    -- El nuevo PGN invalida el análisis anterior: el worker lo rellena.
    "analysisStatus" = 'pending',
    "analysisEngine" = null,
    "analysisDepth"  = null,
    "analyzedAt"     = null,
    "analysisError"  = null,
    "accuracyWhite"  = null,
    "accuracyBlack"  = null,
    "analysisStats"  = null,
    "updatedAt"      = now()
  where id = game_id;

  delete from "NotableMove" where "gameId" = game_id;
  if jsonb_array_length(notable) > 0 then
    insert into "NotableMove" (
      "gameId", "ply", "moveNumber", "color", "san", "classification",
      "comment", "evalText", "fenBefore", "fenAfter"
    )
    select game_id,
           r.ply, r."moveNumber", r.color, r.san, r.classification,
           r.comment, r."evalText", r."fenBefore", r."fenAfter"
    from jsonb_to_recordset(notable) as r(
           "ply" int, "moveNumber" int, "color" text, "san" text,
           "classification" text, "comment" text, "evalText" text,
           "fenBefore" text, "fenAfter" text);
  end if;

  insert into "AnalysisJob" ("gameId", "status", "total", "updatedAt")
  values (game_id, 'pending', (g->>'plyCount')::int + 1, now())
  returning id into v_job_id;

  return jsonb_build_object('ok', true, 'jobId', v_job_id);
end;
$$;

-- --------------------------------------------------------------------------
-- set_move_classification(game_id int, target_ply int, classification text)
-- --------------------------------------------------------------------------
-- Corrección manual del administrador sobre UNA media-jugada. Actualiza el
-- JSON de movimientos (classification + classificationSource='manual') y
-- sincroniza su fila NotableMove, todo en una transacción. classification
-- NULL elimina la clasificación. Las 10 claves deben coincidir con
-- CLASSIFICATION_KEYS de src/lib/pgn/classifications.ts.
create or replace function public.set_move_classification(
  game_id int, target_ply int, classification text
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_moves   jsonb;
  v_data    jsonb;
  v_idx     int := -1;
  v_mv      jsonb;
  v_i       int;
begin
  if not public.is_admin() then
    raise exception 'No autorizado: se requiere rol de administrador.';
  end if;
  if classification is not null and classification not in (
    'brilliant','great','best','excellent','good','book',
    'inaccuracy','mistake','miss','blunder'
  ) then
    raise exception 'Clasificación no válida: «%».', classification;
  end if;

  select "moves" into v_moves from "Game" where id = game_id;
  if v_moves is null then
    raise exception 'Partida no encontrada.';
  end if;

  v_data := v_moves::jsonb;
  if jsonb_typeof(v_data->'moves') <> 'array' then
    raise exception 'El JSON de movimientos de la partida está dañado.';
  end if;

  v_i := 0;
  while v_i < jsonb_array_length(v_data->'moves') loop
    if (v_data->'moves'->v_i->>'ply')::int = target_ply then
      v_idx := v_i;
      exit;
    end if;
    v_i := v_i + 1;
  end loop;
  if v_idx = -1 then
    raise exception 'No existe la media-jugada %.', target_ply;
  end if;

  v_mv := v_data->'moves'->v_idx;
  if classification is not null then
    v_mv := jsonb_set(v_mv, '{classification}', to_jsonb(classification));
    v_mv := jsonb_set(v_mv, '{classificationSource}', to_jsonb('manual'::text));
  else
    v_mv := v_mv - 'classification' - 'classificationSource';
  end if;
  v_data := jsonb_set(v_data, '{moves}',
              jsonb_set(v_data->'moves', ARRAY[to_jsonb(v_idx)::text], v_mv));

  update "Game" set "moves" = v_data::text, "updatedAt" = now()
   where id = game_id;

  delete from "NotableMove" where "gameId" = game_id and "ply" = target_ply;
  if classification is not null then
    insert into "NotableMove" (
      "gameId", "ply", "moveNumber", "color", "san", "classification",
      "comment", "evalText", "fenBefore", "fenAfter"
    ) values (
      game_id, target_ply,
      coalesce((v_mv->>'moveNumber')::int, 1),
      coalesce(v_mv->>'color', 'white'),
      coalesce(v_mv->>'san', '?'),
      classification,
      nullif(v_mv->>'comment',''),
      nullif(v_mv->>'evalText',''),
      coalesce(v_mv->>'fenBefore',''),
      coalesce(v_mv->>'fenAfter','')
    );
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- --------------------------------------------------------------------------
-- enqueue_analysis(game_id int) → jsonb
-- --------------------------------------------------------------------------
-- Crea (o devuelve) el trabajo de análisis de una partida. Idempotente: si
-- ya hay uno activo lo devuelve sin duplicar (además lo impide el índice
-- único parcial de AnalysisJob).
create or replace function public.enqueue_analysis(game_id int)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_ply     int;
  v_job     record;
begin
  if not public.is_admin() then
    raise exception 'No autorizado: se requiere rol de administrador.';
  end if;

  select "plyCount" into v_ply from "Game" where id = game_id;
  if v_ply is null then
    raise exception 'Partida no encontrada.';
  end if;
  if v_ply < 1 then
    raise exception 'La partida no tiene jugadas que analizar.';
  end if;

  select * into v_job from "AnalysisJob"
   where "gameId" = game_id and status in ('pending', 'running');
  if v_job.id is not null then
    return jsonb_build_object('ok', true, 'existing', true,
      'job', jsonb_build_object('id', v_job.id, 'status', v_job.status,
                                'progress', v_job."progress", 'total', v_job."total"));
  end if;

  insert into "AnalysisJob" ("gameId", "status", "total", "updatedAt")
  values (game_id, 'pending', v_ply + 1, now())
  returning * into v_job;

  return jsonb_build_object('ok', true, 'existing', false,
    'job', jsonb_build_object('id', v_job.id, 'status', v_job.status,
                              'progress', v_job."progress", 'total', v_job."total"));
end;
$$;

-- --------------------------------------------------------------------------
-- purge_demo() → jsonb
-- --------------------------------------------------------------------------
-- Elimina TODOS los datos marcados como demostración (isDemo). Las partidas
-- arrastran sus jugadas destacadas y trabajos (CASCADE); los torneos
-- desvinculan sus partidas (SET NULL) antes de borrarse.
create or replace function public.purge_demo()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  n_games int := 0;  n_tours int := 0;  n_enc int := 0;
begin
  if not public.is_admin() then
    raise exception 'No autorizado: se requiere rol de administrador.';
  end if;

  delete from "Game" where "isDemo";
  get diagnostics n_games = row_count;
  delete from "Tournament" where "isDemo";
  get diagnostics n_tours = row_count;
  delete from "Encounter" where "isDemo";
  get diagnostics n_enc = row_count;

  return jsonb_build_object('ok', true, 'deleted',
    jsonb_build_object('games', n_games, 'tournaments', n_tours,
                       'encounters', n_enc));
end;
$$;

-- --------------------------------------------------------------------------
-- log_login_attempt(p_username text, p_success boolean) → boolean
-- --------------------------------------------------------------------------
-- Auditoría de intentos de login (la protección activa contra fuerza bruta
-- la aplica Supabase Auth por su cuenta; esto es el registro histórico).
-- SECURITY DEFINER porque LoginAttempt no admite INSERT directo (sin
-- política): un cliente no puede fabricar registros de terceros. Con
-- acelerador interno: máximo 100 filas por usuario y cuarto de hora.
create or replace function public.log_login_attempt(p_username text, p_success boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := left(lower(coalesce(p_username, '')), 200);
begin
  if v_user = '' then return false; end if;
  if (select count(*) from "LoginAttempt"
       where "username" = v_user
         and "createdAt" > now() - interval '15 minutes') >= 100 then
    return false; -- acelerador: no se registran más filas de este usuario
  end if;
  insert into "LoginAttempt" ("ip", "username", "success")
  values (null, v_user, coalesce(p_success, false));
  return true;
end;
$$;

-- --------------------------------------------------------------------------
-- claim_analysis_job() → jsonb           [SOLO WORKER]
-- --------------------------------------------------------------------------
-- Reclama el trabajo pendiente más antiguo de forma atómica:
-- SELECT … FOR UPDATE SKIP LOCKED garantiza que dos workers nunca toman el
-- mismo trabajo, aunque se ejecuten a la vez. Reinicia cancelRequested y
-- progress (un reintento parte de cero). Devuelve null si no hay trabajo.
--
-- IMPORTANTE: sin comprobación de is_admin() — la identidad del worker es la
-- conexión propietaria (worker de GitHub Actions con DATABASE_URL) o el rol
-- service_role. Ejecución RESTRINGIDA: ni anon ni authenticated pueden
-- llamarla (se revoca abajo).
create or replace function public.claim_analysis_job()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id  int;
  v_row jsonb;
begin
  select id into v_id
    from "AnalysisJob"
   where status = 'pending'
   order by "createdAt" asc
   limit 1
   for update skip locked;

  if v_id is null then
    return null;
  end if;

  update "AnalysisJob" as j
     set status = 'running',
         attempts = attempts + 1,
         "startedAt" = now(),
         "updatedAt" = now(),
         "cancelRequested" = false,
         progress = 0,
         error = null
   where j.id = v_id
  returning to_jsonb(j) into v_row;

  return v_row;
end;
$$;

-- --------------------------------------------------------------------------
-- requeue_stale_analysis_jobs() → int     [SOLO WORKER]
-- --------------------------------------------------------------------------
-- Recuperación de interrupciones: un trabajo en 'running' sin actividad
-- durante 15 minutos significa que su worker murió (cancelado, OOM, caída
-- del runner). Se devuelve a 'pending' si le quedan intentos (< 5); si no,
-- se marca 'failed' con el motivo. Ejecución restringida igual que
-- claim_analysis_job.
create or replace function public.requeue_stale_analysis_jobs()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int := 0;
begin
  update "AnalysisJob"
     set status = 'pending',
         error = 'Worker interrumpido: el trabajo volvió a la cola.',
         "updatedAt" = now()
   where status = 'running'
     and "updatedAt" < now() - interval '15 minutes'
     and attempts < 5;
  get diagnostics n = row_count;

  update "AnalysisJob"
     set status = 'failed',
         error = 'Reintentos agotados tras repetidas interrupciones del worker.',
         "finishedAt" = now(),
         "updatedAt" = now()
   where status = 'running'
     and "updatedAt" < now() - interval '15 minutes'
     and attempts >= 5;

  return n;
end;
$$;

-- --------------------------------------------------------------------------
-- Privilegios de ejecución
-- --------------------------------------------------------------------------
-- Funciones del panel: solo usuarios autenticados (y dentro, cada una
-- comprueba is_admin()).
grant execute on function public.import_game(jsonb) to authenticated;
grant execute on function public.replace_game_pgn(int, jsonb) to authenticated;
grant execute on function public.set_move_classification(int, int, text) to authenticated;
grant execute on function public.enqueue_analysis(int) to authenticated;
grant execute on function public.purge_demo() to authenticated;

-- Auditoría de login: el intento ocurre SIN sesión → anon también puede
-- registrar (el acelerador interno limita el volumen).
grant execute on function public.log_login_attempt(text, boolean) to anon, authenticated;

-- Funciones del worker: NADIE más. Se revoca EXECUTE de PUBLIC (el valor por
-- defecto de PostgreSQL) y de los roles de la API; el propietario (postgres,
-- usado por el worker vía Prisma) y service_role siguen pudiendo ejecutarlas.
revoke execute on function public.claim_analysis_job() from public, anon, authenticated;
revoke execute on function public.requeue_stale_analysis_jobs() from public, anon, authenticated;
grant execute on function public.claim_analysis_job() to service_role;
grant execute on function public.requeue_stale_analysis_jobs() to service_role;
