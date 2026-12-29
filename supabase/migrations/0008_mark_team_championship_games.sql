alter table public."Game"
  add column if not exists "isTeamChampionship" boolean not null default false;
create index if not exists "Game_team_championship_idx"
  on public."Game" ("createdAt" desc)
  where "isTeamChampionship" = true;