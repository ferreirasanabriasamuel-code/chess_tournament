create table if not exists public."TeamChampionshipTeam" (
  "id" uuid primary key default gen_random_uuid(),
  "category" smallint not null check ("category" between 1 and 4),
  "side" text not null check ("side" in ('A','B')),
  "name" text not null,
  "logoUrl" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  unique ("category","side")
);
create table if not exists public."TeamChampionshipPlayer" (
  "id" uuid primary key default gen_random_uuid(),
  "teamId" uuid not null references public."TeamChampionshipTeam"("id") on delete cascade,
  "name" text not null,
  "sortOrder" smallint not null check ("sortOrder" between 1 and 5),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  unique ("teamId","sortOrder"),
  unique ("teamId","name")
);
create table if not exists public."TeamChampionshipGame" (
  "id" uuid primary key default gen_random_uuid(),
  "roundNo" smallint not null check ("roundNo" between 1 and 3),
  "category" smallint not null check ("category" between 1 and 4),
  "playerAId" uuid not null references public."TeamChampionshipPlayer"("id") on delete restrict,
  "playerBId" uuid not null references public."TeamChampionshipPlayer"("id") on delete restrict,
  "gameId" integer not null unique references public."Game"("id") on delete restrict,
  "teamAColor" text not null check ("teamAColor" in ('white','black')),
  "createdAt" timestamptz not null default now(),
  unique ("roundNo","category","playerAId","playerBId"),
  check ("playerAId" <> "playerBId")
);
create index if not exists "TeamChampionshipPlayer_team_order_idx" on public."TeamChampionshipPlayer" ("teamId","sortOrder");
create index if not exists "TeamChampionshipGame_round_category_idx" on public."TeamChampionshipGame" ("roundNo","category");
create index if not exists "TeamChampionshipGame_playerA_idx" on public."TeamChampionshipGame" ("playerAId");
create index if not exists "TeamChampionshipGame_playerB_idx" on public."TeamChampionshipGame" ("playerBId");
create or replace function public.validate_team_championship_game()
returns trigger language plpgsql set search_path = public as $$
declare a_name text; b_name text; a_category smallint; b_category smallint; a_side text; b_side text; white_name text; black_name text;
begin
  select p."name",t."category",t."side" into a_name,a_category,a_side from public."TeamChampionshipPlayer" p join public."TeamChampionshipTeam" t on t."id"=p."teamId" where p."id"=new."playerAId";
  select p."name",t."category",t."side" into b_name,b_category,b_side from public."TeamChampionshipPlayer" p join public."TeamChampionshipTeam" t on t."id"=p."teamId" where p."id"=new."playerBId";
  if a_name is null or b_name is null then raise exception 'No se encontraron los jugadores seleccionados.'; end if;
  if a_category<>new."category" or b_category<>new."category" or a_side<>'A' or b_side<>'B' then raise exception 'Los jugadores no pertenecen a los equipos A y B de esta categoría.'; end if;
  select g."white",g."black" into white_name,black_name from public."Game" g where g."id"=new."gameId";
  if white_name is null or black_name is null then raise exception 'La partida PGN no existe.'; end if;
  if lower(trim(white_name))=lower(trim(a_name)) and lower(trim(black_name))=lower(trim(b_name)) then new."teamAColor":='white';
  elsif lower(trim(white_name))=lower(trim(b_name)) and lower(trim(black_name))=lower(trim(a_name)) then new."teamAColor":='black';
  else raise exception 'Los nombres del PGN no coinciden con los dos jugadores seleccionados.'; end if;
  return new;
end; $$;
drop trigger if exists "TeamChampionshipGame_validate" on public."TeamChampionshipGame";
create trigger "TeamChampionshipGame_validate" before insert or update of "roundNo","category","playerAId","playerBId","gameId" on public."TeamChampionshipGame" for each row execute function public.validate_team_championship_game();
alter table public."TeamChampionshipTeam" enable row level security;
alter table public."TeamChampionshipPlayer" enable row level security;
alter table public."TeamChampionshipGame" enable row level security;
create policy "team_championship_team_public_read" on public."TeamChampionshipTeam" for select to anon,authenticated using (true);
create policy "team_championship_team_admin_insert" on public."TeamChampionshipTeam" for insert to authenticated with check (public.is_admin());
create policy "team_championship_team_admin_update" on public."TeamChampionshipTeam" for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "team_championship_team_admin_delete" on public."TeamChampionshipTeam" for delete to authenticated using (public.is_admin());
create policy "team_championship_player_public_read" on public."TeamChampionshipPlayer" for select to anon,authenticated using (true);
create policy "team_championship_player_admin_insert" on public."TeamChampionshipPlayer" for insert to authenticated with check (public.is_admin());
create policy "team_championship_player_admin_update" on public."TeamChampionshipPlayer" for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "team_championship_player_admin_delete" on public."TeamChampionshipPlayer" for delete to authenticated using (public.is_admin());
create policy "team_championship_game_public_read" on public."TeamChampionshipGame" for select to anon,authenticated using (true);
create policy "team_championship_game_admin_insert" on public."TeamChampionshipGame" for insert to authenticated with check (public.is_admin());
create policy "team_championship_game_admin_update" on public."TeamChampionshipGame" for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "team_championship_game_admin_delete" on public."TeamChampionshipGame" for delete to authenticated using (public.is_admin());
grant select on public."TeamChampionshipTeam",public."TeamChampionshipPlayer",public."TeamChampionshipGame" to anon,authenticated;
grant insert,update,delete on public."TeamChampionshipTeam",public."TeamChampionshipPlayer",public."TeamChampionshipGame" to authenticated;
create or replace view public."TeamChampionshipStandings" with (security_invoker=true) as
with scores as (
 select p."teamId" team_id,tcg."roundNo" round_no,
 case when g."result"='1/2-1/2' then 0.5::numeric when (tcg."teamAColor"='white' and g."result"='1-0') or (tcg."teamAColor"='black' and g."result"='0-1') then 1::numeric when g."result" in ('1-0','0-1') then 0::numeric else 0::numeric end points
 from public."TeamChampionshipGame" tcg join public."TeamChampionshipPlayer" p on p."id"=tcg."playerAId" join public."Game" g on g."id"=tcg."gameId"
 union all
 select p."teamId",tcg."roundNo",
 case when g."result"='1/2-1/2' then 0.5::numeric when (tcg."teamAColor"='white' and g."result"='0-1') or (tcg."teamAColor"='black' and g."result"='1-0') then 1::numeric when g."result" in ('1-0','0-1') then 0::numeric else 0::numeric end
 from public."TeamChampionshipGame" tcg join public."TeamChampionshipPlayer" p on p."id"=tcg."playerBId" join public."Game" g on g."id"=tcg."gameId"
)
select t."id" "teamId",t."category",t."side",t."name",t."logoUrl",
coalesce(sum(s.points) filter(where s.round_no=1),0)::numeric "j1",
coalesce(sum(s.points) filter(where s.round_no=2),0)::numeric "j2",
coalesce(sum(s.points) filter(where s.round_no=3),0)::numeric "j3",
coalesce(sum(s.points),0)::numeric "total",count(s.team_id)::integer "gamesPlayed"
from public."TeamChampionshipTeam" t left join scores s on s.team_id=t."id"
group by t."id",t."category",t."side",t."name",t."logoUrl";
grant select on public."TeamChampionshipStandings" to anon,authenticated;
insert into public."TeamChampionshipTeam" ("category","side","name")
select c.category,s.side,'Equipo '||c.category::text||s.side from generate_series(1,4) c(category) cross join (values('A'),('B')) s(side)
on conflict ("category","side") do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values('team-championship-logos','team-championship-logos',true,2097152,array['image/png','image/jpeg','image/webp']) on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=excluded.allowed_mime_types;
create policy "team_championship_logos_public_read" on storage.objects for select to anon,authenticated using(bucket_id='team-championship-logos');
create policy "team_championship_logos_admin_insert" on storage.objects for insert to authenticated with check(bucket_id='team-championship-logos' and public.is_admin());
create policy "team_championship_logos_admin_update" on storage.objects for update to authenticated using(bucket_id='team-championship-logos' and public.is_admin()) with check(bucket_id='team-championship-logos' and public.is_admin());
create policy "team_championship_logos_admin_delete" on storage.objects for delete to authenticated using(bucket_id='team-championship-logos' and public.is_admin());
