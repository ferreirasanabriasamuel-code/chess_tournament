-- ===========================================================================
-- Chess Tournament — Migración 0001: esquema base (PostgreSQL / Supabase)
-- ===========================================================================
-- Origen: conversión del esquema Prisma (SQLite → PostgreSQL). Generado con
-- `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma`
-- y complementado con:
--   * AdminProfile.id → auth.users(id) ON DELETE CASCADE (Supabase Auth)
--   * índice único parcial en AnalysisJob (un solo trabajo activo por partida)
--   * valores por defecto en "updatedAt"
--
-- Las tablas usan los nombres EXACTOS de los modelos Prisma ("Game",
-- "divisionId", …) para que el worker de análisis y los scripts funcionen sin
-- cambios de código. NO renombrar.
--
-- Idempotencia: se puede volver a ejecutar con DROP ... IF EXISTS previo, pero
-- lo normal es aplicarla una sola vez sobre un proyecto vacío (o tras una
-- exportación limpia). Las migraciones siguientes (RLS, funciones) son
-- independientes.
-- ===========================================================================

-- CreateTable
CREATE TABLE "Division" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "categoryNumber" INTEGER NOT NULL,
    "divisionLetter" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "Division_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tournament" (
    "id" SERIAL NOT NULL,
    "divisionId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "date" TEXT,
    "sortDate" TEXT,
    "location" TEXT,
    "finalist1" TEXT,
    "finalist2" TEXT,
    "result" TEXT,
    "champion" TEXT,
    "notes" TEXT,
    "finalGameId" INTEGER,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tournament_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Encounter" (
    "id" SERIAL NOT NULL,
    "divisionAId" INTEGER NOT NULL,
    "divisionBId" INTEGER NOT NULL,
    "date" TEXT,
    "sortDate" TEXT,
    "playerA" TEXT NOT NULL,
    "playerB" TEXT NOT NULL,
    "playerAColor" TEXT NOT NULL DEFAULT 'white',
    "result" TEXT,
    "gameId" INTEGER,
    "notes" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Encounter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Game" (
    "id" SERIAL NOT NULL,
    "white" TEXT NOT NULL,
    "black" TEXT NOT NULL,
    "whiteElo" TEXT,
    "blackElo" TEXT,
    "event" TEXT,
    "site" TEXT,
    "date" TEXT,
    "sortDate" TEXT,
    "round" TEXT,
    "result" TEXT NOT NULL,
    "eco" TEXT,
    "openingName" TEXT,
    "pgnOriginal" TEXT NOT NULL,
    "pgnHash" TEXT NOT NULL,
    "moves" TEXT NOT NULL,
    "headers" TEXT NOT NULL,
    "plyCount" INTEGER NOT NULL,
    "hasEvals" BOOLEAN NOT NULL DEFAULT false,
    "analysisStatus" TEXT NOT NULL DEFAULT 'none',
    "analysisEngine" TEXT,
    "analysisDepth" INTEGER,
    "analyzedAt" TIMESTAMP(3),
    "analysisError" TEXT,
    "accuracyWhite" DOUBLE PRECISION,
    "accuracyBlack" DOUBLE PRECISION,
    "analysisStats" TEXT,
    "divisionId" INTEGER,
    "tournamentId" INTEGER,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Game_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotableMove" (
    "id" SERIAL NOT NULL,
    "gameId" INTEGER NOT NULL,
    "ply" INTEGER NOT NULL,
    "moveNumber" INTEGER NOT NULL,
    "color" TEXT NOT NULL,
    "san" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "comment" TEXT,
    "evalText" TEXT,
    "fenBefore" TEXT NOT NULL,
    "fenAfter" TEXT NOT NULL,

    CONSTRAINT "NotableMove_pkey" PRIMARY KEY ("id")
);

-- CreateTable
-- Perfil administrativo: vincula un usuario de Supabase Auth (auth.users,
-- gestionado por la plataforma) con su rol en el panel. Las credenciales
-- NUNCA viven aquí: contraseñas y sesiones las gestiona Supabase Auth.
CREATE TABLE "AdminProfile" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'admin',
    "displayName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
-- Auditoría de intentos de inicio de sesión (complemento del limitador de
-- velocidad integrado de Supabase Auth). La inserta la función RPC
-- log_login_attempt; el grueso de la protección contra fuerza bruta la
-- aplica Supabase Auth por su cuenta.
CREATE TABLE "LoginAttempt" (
    "id" SERIAL NOT NULL,
    "ip" TEXT,
    "username" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
-- Cola de trabajos de análisis con Stockfish. Estados:
--   pending  → esperando worker
--   running  → un worker lo reclamó (claim_analysis_job)
--   done     → análisis terminado (analyzed o incomplete en la partida)
--   failed   → el motor no produjo ninguna evaluación
CREATE TABLE "AnalysisJob" (
    "id" SERIAL NOT NULL,
    "gameId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 0,
    "cancelRequested" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalysisJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Division_code_key" ON "Division"("code");
CREATE INDEX "Division_sortOrder_idx" ON "Division"("sortOrder");

CREATE UNIQUE INDEX "Tournament_finalGameId_key" ON "Tournament"("finalGameId");
CREATE INDEX "Tournament_divisionId_sortDate_idx" ON "Tournament"("divisionId", "sortDate");

CREATE UNIQUE INDEX "Encounter_gameId_key" ON "Encounter"("gameId");
CREATE INDEX "Encounter_divisionAId_divisionBId_sortDate_idx" ON "Encounter"("divisionAId", "divisionBId", "sortDate");

CREATE UNIQUE INDEX "Game_pgnHash_key" ON "Game"("pgnHash");
CREATE INDEX "Game_divisionId_idx" ON "Game"("divisionId");
CREATE INDEX "Game_tournamentId_idx" ON "Game"("tournamentId");
CREATE INDEX "Game_eco_idx" ON "Game"("eco");
CREATE INDEX "Game_sortDate_idx" ON "Game"("sortDate");

CREATE INDEX "NotableMove_classification_idx" ON "NotableMove"("classification");
CREATE INDEX "NotableMove_gameId_ply_idx" ON "NotableMove"("gameId", "ply");

CREATE INDEX "LoginAttempt_username_createdAt_idx" ON "LoginAttempt"("username", "createdAt");
CREATE INDEX "LoginAttempt_createdAt_idx" ON "LoginAttempt"("createdAt");

CREATE INDEX "AnalysisJob_status_createdAt_idx" ON "AnalysisJob"("status", "createdAt");

-- Índice único parcial: como máximo UN trabajo activo (pending o running) por
-- partida. Es la barrera anti-duplicados a nivel de base de datos: aunque dos
-- administradores pulsen «analizar» a la vez, la segunda inserción falla y la
-- función enqueue_analysis devuelve el trabajo existente.
CREATE UNIQUE INDEX "AnalysisJob_gameId_active_key"
    ON "AnalysisJob"("gameId") WHERE status IN ('pending', 'running');

-- AddForeignKey
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "Division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_finalGameId_fkey" FOREIGN KEY ("finalGameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Encounter" ADD CONSTRAINT "Encounter_divisionAId_fkey" FOREIGN KEY ("divisionAId") REFERENCES "Division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Encounter" ADD CONSTRAINT "Encounter_divisionBId_fkey" FOREIGN KEY ("divisionBId") REFERENCES "Division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Encounter" ADD CONSTRAINT "Encounter_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Game" ADD CONSTRAINT "Game_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "Division"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Game" ADD CONSTRAINT "Game_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "NotableMove" ADD CONSTRAINT "NotableMove_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnalysisJob" ADD CONSTRAINT "AnalysisJob_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AdminProfile → auth.users (Supabase Auth). Si el usuario se elimina del
-- proyecto, su perfil administrativo desaparece con él.
ALTER TABLE "AdminProfile" ADD CONSTRAINT "AdminProfile_id_fkey"
    FOREIGN KEY ("id") REFERENCES auth.users("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Restricción de dominio del rol (por ahora solo existe 'admin'; la columna
-- queda lista para futuros roles sin cambiar esquema).
ALTER TABLE "AdminProfile" ADD CONSTRAINT "AdminProfile_role_check" CHECK ("role" IN ('admin'));
