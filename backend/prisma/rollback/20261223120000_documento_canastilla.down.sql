-- Reversa de 20261223120000_documento_canastilla.
--
-- PostgreSQL no permite quitar un valor de un enum: se crea el tipo sin
-- CANASTILLA y se cambia la columna. No se borra ningún documento: las
-- Canastillas ya cargadas quedan como documentos «anteriores» (sin clave
-- del catálogo, con su nombre, fechas y archivo).
--
-- El código anterior no conoce el valor CANASTILLA y fallaría al leer un
-- vehículo que lo tenga: aplicar esta reversa antes de arrancarlo.
--
-- Uso (en backend/), con PM2 detenido:
--   psql -v ON_ERROR_STOP=1 -f prisma/rollback/20261223120000_documento_canastilla.down.sql   (credenciales por ~/.pgpass)

BEGIN;

ALTER TYPE "TipoDocumentoVehiculo" RENAME TO "TipoDocumentoVehiculo_old";
CREATE TYPE "TipoDocumentoVehiculo" AS ENUM ('SOAT', 'REVISION_TECNICA', 'SEGURO_TODO_RIESGO', 'TARJETA_PROPIEDAD', 'HABILITACION_VEHICULAR', 'LUNAS_POLARIZADAS', 'BRAZO_HIDRAULICO');
ALTER TABLE "documentos_vehiculo"
  ALTER COLUMN "tipo_documento" TYPE "TipoDocumentoVehiculo"
  USING (NULLIF("tipo_documento"::text, 'CANASTILLA')::"TipoDocumentoVehiculo");
DROP TYPE "TipoDocumentoVehiculo_old";

DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261223120000_documento_canastilla';

COMMIT;
