-- ===========================================================================
-- Chess Tournament — Migración 0002: Row Level Security y función is_admin()
-- ===========================================================================
-- Principio: los permisos se validan EN EL SERVIDOR (base de datos), nunca
-- ocultando botones en el navegador.
--   * Lectura pública (rol anon): datos de torneos, partidas, jugadas y
--     enfrentamientos — todo lo que ve el sitio estático de GitHub Pages.
--   * Escritura (rol authenticated): SOLO administradores (is_admin()).
--   * Cola de análisis: solo administradores (el worker de GitHub Actions
--     se conecta como propietario de la base y no pasa por RLS).
--   * Perfiles administrativos: cada usuario ve su propia fila; los
--     administradores ven y gestionan todas.
--
-- is_admin() es SECURITY DEFINER con search_path fijo: consulta AdminProfile
-- sin recursión de RLS y sin filtrar por auth.uid() en la propia tabla.
-- ===========================================================================

-- --------------------------------------------------------------------------
-- Función de rol: ¿el llamador actual es administrador?
--   * Conexión propietaria (login postgres: worker de GitHub Actions y
--     scripts con DATABASE_URL): SIEMPRE administradora — ya es de confianza
--     (es el dueño de las tablas). NÓTESE: se comprueba session_user porque
--     dentro de una función SECURITY DEFINER current_user siempre es el
--     propietario; PostgREST (la API pública) inicia sesión como
--     «authenticator», nunca como «postgres».
--   * Rol authenticated (navegador, vía PostgREST): exige fila en
--     AdminProfile con role='admin'.
-- SECURITY DEFINER con search_path fijo: consulta AdminProfile sin recursión
-- de RLS y sin filtrar por auth.uid() en la propia tabla.
-- --------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    session_user = 'postgres'
    or exists(
      select 1 from public."AdminProfile"
      where "id" = auth.uid() and "role" = 'admin'
    )
$$;

-- Las políticas la evalúan con los privilegios del llamador.
grant execute on function public.is_admin() to anon, authenticated;

-- --------------------------------------------------------------------------
-- Division
-- --------------------------------------------------------------------------
alter table public."Division" enable row level security;

create policy "division_public_read" on public."Division"
  for select to anon, authenticated using (true);
create policy "division_admin_insert" on public."Division"
  for insert to authenticated with check (is_admin());
create policy "division_admin_update" on public."Division"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "division_admin_delete" on public."Division"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- Tournament
-- --------------------------------------------------------------------------
alter table public."Tournament" enable row level security;

create policy "tournament_public_read" on public."Tournament"
  for select to anon, authenticated using (true);
create policy "tournament_admin_insert" on public."Tournament"
  for insert to authenticated with check (is_admin());
create policy "tournament_admin_update" on public."Tournament"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "tournament_admin_delete" on public."Tournament"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- Encounter
-- --------------------------------------------------------------------------
alter table public."Encounter" enable row level security;

create policy "encounter_public_read" on public."Encounter"
  for select to anon, authenticated using (true);
create policy "encounter_admin_insert" on public."Encounter"
  for insert to authenticated with check (is_admin());
create policy "encounter_admin_update" on public."Encounter"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "encounter_admin_delete" on public."Encounter"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- Game
-- --------------------------------------------------------------------------
alter table public."Game" enable row level security;

create policy "game_public_read" on public."Game"
  for select to anon, authenticated using (true);
create policy "game_admin_insert" on public."Game"
  for insert to authenticated with check (is_admin());
create policy "game_admin_update" on public."Game"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "game_admin_delete" on public."Game"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- NotableMove
-- --------------------------------------------------------------------------
alter table public."NotableMove" enable row level security;

create policy "notable_move_public_read" on public."NotableMove"
  for select to anon, authenticated using (true);
create policy "notable_move_admin_insert" on public."NotableMove"
  for insert to authenticated with check (is_admin());
create policy "notable_move_admin_update" on public."NotableMove"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "notable_move_admin_delete" on public."NotableMove"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- AnalysisJob — visible solo para administradores (el worker no pasa por RLS)
-- --------------------------------------------------------------------------
alter table public."AnalysisJob" enable row level security;

create policy "analysis_job_admin_read" on public."AnalysisJob"
  for select to authenticated using (is_admin());
create policy "analysis_job_admin_insert" on public."AnalysisJob"
  for insert to authenticated with check (is_admin());
create policy "analysis_job_admin_update" on public."AnalysisJob"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "analysis_job_admin_delete" on public."AnalysisJob"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- AdminProfile — cada usuario ve su fila; los administradores, todas
-- --------------------------------------------------------------------------
alter table public."AdminProfile" enable row level security;

create policy "admin_profile_self_or_admin_read" on public."AdminProfile"
  for select to authenticated using ("id" = auth.uid() or is_admin());
create policy "admin_profile_admin_insert" on public."AdminProfile"
  for insert to authenticated with check (is_admin());
create policy "admin_profile_admin_update" on public."AdminProfile"
  for update to authenticated using (is_admin()) with check (is_admin());
create policy "admin_profile_admin_delete" on public."AdminProfile"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- LoginAttempt — auditoría: solo lectura para administradores; la inserción
-- la hace la función RPC log_login_attempt (SECURITY DEFINER). Sin INSERT
-- directo: un usuario anónimo no puede fabricar registros.
-- --------------------------------------------------------------------------
alter table public."LoginAttempt" enable row level security;

create policy "login_attempt_admin_read" on public."LoginAttempt"
  for select to authenticated using (is_admin());
create policy "login_attempt_admin_delete" on public."LoginAttempt"
  for delete to authenticated using (is_admin());

-- --------------------------------------------------------------------------
-- Privilegios explícitos (defensa en profundidad; en Supabase ya existen
-- privilegios por defecto, aquí quedan documentados y garantizados):
--   * anon: solo SELECT en tablas públicas.
--   * authenticated: SELECT en públicas + escrituras según políticas.
--   * Ninguna tabla concede escritura a anon.
-- --------------------------------------------------------------------------
grant select on public."Division", public."Tournament", public."Encounter",
  public."Game", public."NotableMove" to anon, authenticated;
grant insert, update, delete on public."Division", public."Tournament",
  public."Encounter", public."Game", public."NotableMove",
  public."AnalysisJob", public."AdminProfile", public."LoginAttempt" to authenticated;
grant select on public."AnalysisJob", public."AdminProfile", public."LoginAttempt" to authenticated;

-- Las inserciones (directas o vía funciones SECURITY INVOKER como import_game)
-- consumen las secuencias SERIAL: sin USAGE, Postgres deniega el id.
grant usage, select on all sequences in schema public to authenticated;
-- Y para cualquier secuencia creada en el futuro por migraciones posteriores.
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
