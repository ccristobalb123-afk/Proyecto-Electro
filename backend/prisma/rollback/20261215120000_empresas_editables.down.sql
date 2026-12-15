-- Reversa de 20261215120000_empresas_editables.
--
-- Borra los datos fiscales de las empresas, sus fechas de alta/edición,
-- el índice de nombre sin mayúsculas y el cargo de los usuarios.
-- Las filas de empresas NO se borran: si se dio de alta alguna empresa
-- nueva, sigue existiendo (con su nombre y slug), pero el código anterior
-- solo reconoce "corevex" y "electro". Antes de volver atrás, revisa qué
-- quedaría huérfano y anota los datos que quieras conservar:
--   psql -c "SELECT id, nombre, slug, razon_social, ruc, domicilio, actividad_economica FROM empresas;"
--   psql -c "SELECT id, usuario, cargo FROM usuarios WHERE cargo IS NOT NULL;"
--
-- Uso (en backend/), con el código ANTERIOR ya restaurado y PM2 detenido:
--   psql -v ON_ERROR_STOP=1 -f prisma/rollback/20261215120000_empresas_editables.down.sql   (credenciales por ~/.pgpass)
--   psql -c "DELETE FROM _prisma_migrations WHERE migration_name = '20261215120000_empresas_editables';"

BEGIN;
DROP INDEX IF EXISTS "empresas_nombre_lower_key";
DROP INDEX IF EXISTS "empresas_ruc_key";
ALTER TABLE "empresas" DROP COLUMN IF EXISTS "razon_social",
  DROP COLUMN IF EXISTS "ruc",
  DROP COLUMN IF EXISTS "domicilio",
  DROP COLUMN IF EXISTS "actividad_economica",
  DROP COLUMN IF EXISTS "creado_en",
  DROP COLUMN IF EXISTS "actualizado_en";
ALTER TABLE "usuarios" DROP COLUMN IF EXISTS "cargo";
COMMIT;
