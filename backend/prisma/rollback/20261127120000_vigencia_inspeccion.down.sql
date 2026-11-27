-- Reversa de 20261127120000_vigencia_inspeccion.
--
-- Borra la vigencia de los tipos y la marca de fecha manual de los
-- equipos. Las fechas de inspección y vencimiento de los equipos NO se
-- tocan (las calculadas quedan guardadas como cualquier otra fecha).
-- Se pierden las vigencias configuradas: anótalas antes si las vas a
-- volver a cargar
--   psql -c "SELECT id, nombre, vigencia_meses FROM categorias_equipo WHERE vigencia_meses IS NOT NULL;"
--
-- Uso (en backend/), con el código ANTERIOR ya restaurado y PM2 detenido:
--   psql -v ON_ERROR_STOP=1 -f prisma/rollback/20261127120000_vigencia_inspeccion.down.sql   (credenciales por ~/.pgpass)
--   psql -c "DELETE FROM _prisma_migrations WHERE migration_name = '20261127120000_vigencia_inspeccion';"

BEGIN;
ALTER TABLE "categorias_equipo" DROP CONSTRAINT IF EXISTS "categorias_equipo_vigencia_meses_check";
ALTER TABLE "categorias_equipo" DROP COLUMN IF EXISTS "vigencia_meses";
ALTER TABLE "equipos" DROP COLUMN IF EXISTS "vencimiento_manual";
COMMIT;
