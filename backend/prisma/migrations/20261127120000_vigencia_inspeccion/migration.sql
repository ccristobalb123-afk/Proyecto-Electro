-- Vigencia de inspección por tipo de equipo.
--
-- La fecha de vencimiento de un equipo se calcula como fecha de
-- inspección + N meses según su tipo (lib/vigenciaInspeccion.js), en el
-- alta y al aprobar una inspección; el usuario puede corregirla a mano.
--
-- Estructura (aditiva, nada más del esquema cambia):
--   categorias_equipo.vigencia_meses  INTEGER NULL, 1 a 60 (CHECK).
--     NULL = sin vigencia (el vencimiento se escribe a mano, como hasta hoy).
--     Ningún tipo queda con vigencia: la configura un SuperAdmin.
--   equipos.vencimiento_manual  BOOLEAN NOT NULL.
--     Los equipos que ya existen quedan en true: sus fechas de vencimiento
--     las escribió alguien a mano, ninguna salió de una vigencia. Los
--     nuevos toman el valor que decide el backend (default false).
-- Ninguna fecha de ningún equipo se modifica.
-- Reversa en prisma/rollback/20261127120000_vigencia_inspeccion.down.sql

ALTER TABLE "categorias_equipo" ADD COLUMN "vigencia_meses" INTEGER;
ALTER TABLE "categorias_equipo" ADD CONSTRAINT "categorias_equipo_vigencia_meses_check"
  CHECK ("vigencia_meses" IS NULL OR "vigencia_meses" BETWEEN 1 AND 60);

ALTER TABLE "equipos" ADD COLUMN "vencimiento_manual" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "equipos" ALTER COLUMN "vencimiento_manual" SET DEFAULT false;
