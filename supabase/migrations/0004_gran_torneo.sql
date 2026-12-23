-- Gran Torneo: una edición activa, cuatro representantes y tres partidas eliminatorias.
alter table public."Game" add column if not exists "isGranTournament" boolean not null default false;
create table if not exists public."GranTournament" (
  "id" smallint primary key default 1 check ("id" = 1),
  "category1DivisionId" bigint references public."Division"("id") on delete set null,
  "category1Player" text,
  "category2DivisionId" bigint references public."Division"("id") on delete set null,
  "category2Player" text,
  "category3DivisionId" bigint references public."Division"("id") on delete set null,
  "category3Player" text,
  "category4DivisionId" bigint references public."Division"("id") on delete set null,
  "category4Player" text,
  "semi1GameId" bigint references public."Game"("id") on delete set null,
  "semi2GameId" bigint references public."Game"("id") on delete set null,
  "finalGameId" bigint references public."Game"("id") on delete set null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

alter table public."GranTournament" enable row level security;
drop policy if exists "gran_tournament_public_read" on public."GranTournament";
create policy "gran_tournament_public_read" on public."GranTournament"
  for select to anon, authenticated using (true);
drop policy if exists "gran_tournament_admin_insert" on public."GranTournament";
create policy "gran_tournament_admin_insert" on public."GranTournament"
  for insert to authenticated with check (is_admin());
drop policy if exists "gran_tournament_admin_update" on public."GranTournament";
create policy "gran_tournament_admin_update" on public."GranTournament"
  for update to authenticated using (is_admin()) with check (is_admin());
drop policy if exists "gran_tournament_admin_delete" on public."GranTournament";
create policy "gran_tournament_admin_delete" on public."GranTournament"
  for delete to authenticated using (is_admin());
grant select on public."GranTournament" to anon, authenticated;
grant insert, update, delete on public."GranTournament" to authenticated;
insert into public."GranTournament" ("id") values (1) on conflict ("id") do nothing;
