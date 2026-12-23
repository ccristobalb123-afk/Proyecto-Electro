-- Documento «Canastilla» para vehículos de tipo Grúa.
--
-- Solo agrega un valor al catálogo de documentos (aditiva: ninguna fila
-- cambia y las grúas existentes quedan como están).
-- Reversa en prisma/rollback/20261223120000_documento_canastilla.down.sql

ALTER TYPE "TipoDocumentoVehiculo" ADD VALUE 'CANASTILLA';
