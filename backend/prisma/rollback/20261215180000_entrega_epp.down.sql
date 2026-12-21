-- Reversa de 20261215180000_entrega_epp.
--
-- BORRA todas las entregas de EPP, el catálogo de tipos de EPP y los
-- vínculos persona–empresa sin contrato. Las personas dadas de alta desde
-- EPP (tabla personal) NO se borran: quedan como personal sin contrato,
-- igual que cualquier persona cuyo contrato se eliminó. Antes de volver
-- atrás, exporta lo que quieras conservar (o descarga los kardex desde la
-- app):
--   psql -c "\copy (SELECT * FROM entregas_epp) TO 'entregas_epp.csv' CSV HEADER"
--   psql -c "\copy (SELECT * FROM tipos_epp) TO 'tipos_epp.csv' CSV HEADER"
--   psql -c "\copy (SELECT * FROM personal_empresas) TO 'personal_empresas.csv' CSV HEADER"
-- Los permisos del módulo (usuario_modulos.modulo = 'epp') también se
-- quitan: el código anterior no conoce ese módulo.
--
-- Uso (en backend/), con el código ANTERIOR ya restaurado y PM2 detenido:
--   psql -v ON_ERROR_STOP=1 -f prisma/rollback/20261215180000_entrega_epp.down.sql   (credenciales por ~/.pgpass)
--   psql -c "DELETE FROM _prisma_migrations WHERE migration_name = '20261215180000_entrega_epp';"

BEGIN;
DROP TABLE IF EXISTS "entregas_epp";
DROP TABLE IF EXISTS "tipos_epp";
DROP TABLE IF EXISTS "personal_empresas";
DROP TYPE IF EXISTS "MotivoEntregaEpp";
DELETE FROM "usuario_modulos" WHERE "modulo" = 'epp';
DELETE FROM "alertas_notificadas" WHERE "tipo" = 'entrega_epp';
COMMIT;
