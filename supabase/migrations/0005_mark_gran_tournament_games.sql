-- Keep Gran Torneo PGNs separate from the general game archive.
alter table public."Game" add column if not exists "isGranTournament" boolean not null default false;
