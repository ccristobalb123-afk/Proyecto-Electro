-- Módulo «Entrega de EPP» (kardex PP-SST-F-045).
--
-- Estructura (aditiva: no se borra ni se cambia ningún dato existente):
--   tipos_epp          catálogo global de tipos de EPP (nombre único, también
--                      sin distinguir mayúsculas; vida útil 1 a 120 meses o
--                      NULL; activo). Empieza vacío: se carga desde la app.
--   entregas_epp       cada entrega (una fila del kardex): empresa,
--                      trabajador, tipo, cantidad 1 a 999, motivo D/H/R,
--                      fecha de entrega, fecha de renovación (NULL = no se
--                      renueva) y no anterior a la entrega, comentario, y
--                      auditoría: quién y cuándo la registró, editó o
--                      eliminó (borrado lógico).
--   personal_empresas  vínculo simple persona–empresa SIN contrato (para
--                      empresas que no registran contratos en Activo360).
--                      No tiene fechas ni genera avisos; RRHH no lo lee.
-- El permiso del módulo ("epp") es una fila de usuario_modulos (texto): no
-- necesita cambios de estructura.
-- Reversa en prisma/rollback/20261215180000_entrega_epp.down.sql

-- CreateEnum
CREATE TYPE "MotivoEntregaEpp" AS ENUM ('DOTACION', 'RENOVACION', 'REPOSICION');

-- CreateTable
CREATE TABLE "personal_empresas" (
    "personal_id" INTEGER NOT NULL,
    "empresa_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personal_empresas_pkey" PRIMARY KEY ("personal_id","empresa_id")
);

-- CreateTable
CREATE TABLE "tipos_epp" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "vida_util_meses" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tipos_epp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregas_epp" (
    "id" SERIAL NOT NULL,
    "empresa_id" INTEGER NOT NULL,
    "personal_id" INTEGER NOT NULL,
    "tipo_epp_id" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "motivo" "MotivoEntregaEpp" NOT NULL,
    "fecha_entrega" DATE NOT NULL,
    "fecha_renovacion" DATE,
    "renovacion_manual" BOOLEAN NOT NULL DEFAULT false,
    "comentario" TEXT,
    "creado_por_id" INTEGER,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_por_id" INTEGER,
    "actualizado_en" TIMESTAMP(3),
    "eliminado_por_id" INTEGER,
    "eliminado_en" TIMESTAMP(3),

    CONSTRAINT "entregas_epp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tipos_epp_nombre_key" ON "tipos_epp"("nombre");

-- CreateIndex
CREATE INDEX "entregas_epp_empresa_id_tipo_epp_id_personal_id_idx" ON "entregas_epp"("empresa_id", "tipo_epp_id", "personal_id");

-- CreateIndex
CREATE INDEX "entregas_epp_personal_id_idx" ON "entregas_epp"("personal_id");

-- AddForeignKey
ALTER TABLE "personal_empresas" ADD CONSTRAINT "personal_empresas_personal_id_fkey" FOREIGN KEY ("personal_id") REFERENCES "personal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_empresas" ADD CONSTRAINT "personal_empresas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_personal_id_fkey" FOREIGN KEY ("personal_id") REFERENCES "personal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_tipo_epp_id_fkey" FOREIGN KEY ("tipo_epp_id") REFERENCES "tipos_epp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_eliminado_por_id_fkey" FOREIGN KEY ("eliminado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Reglas que Prisma no expresa (las valida también el backend).
CREATE UNIQUE INDEX "tipos_epp_nombre_lower_key" ON "tipos_epp"(lower("nombre"));
ALTER TABLE "tipos_epp" ADD CONSTRAINT "tipos_epp_vida_util_rango"
  CHECK ("vida_util_meses" IS NULL OR "vida_util_meses" BETWEEN 1 AND 120);
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_cantidad_rango"
  CHECK ("cantidad" BETWEEN 1 AND 999);
ALTER TABLE "entregas_epp" ADD CONSTRAINT "entregas_epp_renovacion_posterior"
  CHECK ("fecha_renovacion" IS NULL OR "fecha_renovacion" >= "fecha_entrega");
