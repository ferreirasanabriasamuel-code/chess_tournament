-- Marca una única partida decisiva por cada pareo A/B y permite
-- sincronizar automáticamente sus cuatro ganadores con GranTournament.
alter table public."Encounter"
  add column if not exists "isQualification" boolean not null default false;

create unique index if not exists "Encounter_one_qualification_per_pair"
  on public."Encounter" ("divisionAId", "divisionBId")
  where "isQualification" = true;

create index if not exists "Encounter_qualification_lookup"
  on public."Encounter" ("isQualification", "divisionAId", "divisionBId");
