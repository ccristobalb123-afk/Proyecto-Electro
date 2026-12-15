-- Empresas editables desde Administración › Empresas, y cargo del usuario.
--
-- Hasta ahora las empresas eran solo dos filas (CorevexSAC y ElectroSAC)
-- y el código las tenía escritas a mano. Desde esta versión la lista sale
-- de esta tabla, y un SuperAdmin da de alta y edita empresas.
--
-- Estructura (aditiva: no se borra ni se cambia ningún dato existente):
--   empresas.razon_social, ruc, domicilio, actividad_economica  TEXT NULL
--     Datos fiscales para la cabecera de los formatos impresos. Las dos
--     empresas actuales quedan con los cuatro en NULL (se completan desde
--     la pantalla nueva). El RUC es único si se llena (lo valida
--     lib/ruc.js antes de guardar).
--   empresas.creado_en, actualizado_en  TIMESTAMP NOT NULL DEFAULT now()
--   índice único sobre lower(nombre): "corevexsac" no puede convivir con
--     "CorevexSAC". (Las dos empresas actuales tienen nombres distintos.)
--   usuarios.cargo  TEXT NULL — se edita en Administración › Usuarios.
-- Los slugs "corevex" y "electro" no cambian.
-- Reversa en prisma/rollback/20261215120000_empresas_editables.down.sql

ALTER TABLE "empresas" ADD COLUMN "razon_social" TEXT,
ADD COLUMN "ruc" TEXT,
ADD COLUMN "domicilio" TEXT,
ADD COLUMN "actividad_economica" TEXT,
ADD COLUMN "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "actualizado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX "empresas_ruc_key" ON "empresas"("ruc");
CREATE UNIQUE INDEX "empresas_nombre_lower_key" ON "empresas"(lower("nombre"));

ALTER TABLE "usuarios" ADD COLUMN "cargo" TEXT;
