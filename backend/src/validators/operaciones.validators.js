import { z } from "zod";
import { empresaSchema } from "./empresas.validators.js";
import { CLAVES_DOCUMENTO } from "../lib/documentosVehiculo.js";


// ---- Tipos de equipo ----
// Formato y largo; las reglas (nombre único, Código o Serial, cambios
// que dejarían datos inconsistentes) las valida categoriasEquipo.service.js.
const camposTipoSchema = z.array(z.enum(["codigo", "marca", "pasos", "serial", "talla", "lote", "fechaFabricacion"])).max(7);

export const crearTipoEquipoSchema = z.object({
  nombre: z.string().trim().min(1, "Escribe el nombre del tipo.").max(60, "El nombre del tipo puede tener hasta 60 caracteres."),
  destino: z.enum(["camion", "persona"], { message: "Elige a quién se asigna: Camión o Persona." }),
  variasPorDestinatario: z.boolean().optional(),
  camposRequeridos: camposTipoSchema,
});

// Todo opcional: solo se cambia lo que llega.
export const actualizarTipoEquipoSchema = z.object({
  nombre: z.string().trim().min(1, "Escribe el nombre del tipo.").max(60, "El nombre del tipo puede tener hasta 60 caracteres.").optional(),
  destino: z.enum(["camion", "persona"], { message: "Elige a quién se asigna: Camión o Persona." }).optional(),
  variasPorDestinatario: z.boolean().optional(),
  camposRequeridos: camposTipoSchema.optional(),
  activo: z.boolean().optional(),
});

// Vigencia de inspección del tipo: meses enteros de 1 a 60, o null (sin vigencia).
export const vigenciaInspeccionSchema = z.object({
  vigenciaMeses: z.union([
    z
      .number({ invalid_type_error: "La vigencia debe ser un número de meses." })
      .int("La vigencia debe ser un número entero de meses.")
      .min(1, "La vigencia debe estar entre 1 y 60 meses.")
      .max(60, "La vigencia debe estar entre 1 y 60 meses."),
    z.null(),
  ]),
});

// ---- Equipos ----
export const listarEquiposQuerySchema = z.object({
  empresa: empresaSchema.optional(),
  categoria: z.string().optional(),
  estado: z.enum(["disponible", "asignado", "mantenimiento", "vencido", "debaja"]).optional(),
  q: z.string().trim().optional(),
});

// Campos por tipo de equipo: todos opcionales ACÁ. Cuáles son
// obligatorios y cuáles se ignoran lo decide el servicio según el tipo
// (campos_requeridos del tipo, en la base). Acá solo se limita el formato y el largo.
const textoCorto = (max) => z.union([z.string().trim().max(max, `Máximo ${max} caracteres.`), z.null()]).optional();
const camposPorTipo = {
  codigo: textoCorto(40),
  marca: textoCorto(60),
  serial: textoCorto(40),
  talla: textoCorto(10),
  lote: textoCorto(40),
  pasos: z.union([z.number().int(), z.string().trim().max(3, "Pasos debe ser un número entero mayor que 0."), z.null()]).optional(),
  fechaFabricacion: textoCorto(10),
  fechaInspeccion: textoCorto(10),
  fechaVencimiento: textoCorto(10),
  diasAnticipacion: z.union([z.number().int(), z.null()]).optional(),
};

export const crearEquipoSchema = z.object({
  categoria: z.string().min(1, "Selecciona el tipo de equipo."),
  empresa: empresaSchema,
  ...camposPorTipo,
  // Exactamente 2 (el servicio valida además formato y tamaño).
  fotos: z.array(z.string().nullable(), { message: "Agrega las 2 fotos del equipo." }).length(2, "Agrega las 2 fotos del equipo."),
});

// Editar NO incluye "empresa" a propósito — cambiarle de empresa a un
// equipo ya existente (con historial, posiblemente asignado a un
// camión de esa empresa) es un cambio de negocio distinto, no una
// simple corrección de datos. camposValores solo para categorías
// antiguas sin tipo.
export const actualizarEquipoSchema = z.object({
  categoria: z.string().min(1, "Selecciona el tipo de equipo."),
  ...camposPorTipo,
  camposValores: z.record(z.string(), z.string()).optional(),
});

// Cada una: "actual" (mantener la que tiene) o una foto nueva. Siempre 2.
const dosFotosSchema = z
  .array(z.string().nullable(), { message: "El equipo debe quedar con exactamente 2 fotos." })
  .length(2, "El equipo debe quedar con exactamente 2 fotos.");

export const actualizarFotosSchema = z.object({
  fotos: dosFotosSchema,
});

export const cambiarEstadoSchema = z.object({
  estado: z.enum(["disponible", "asignado", "mantenimiento", "vencido", "debaja"]),
  // "vencido" llega hasta el servicio solo para rechazarlo con un mensaje
  // claro: se asigna automáticamente por fecha, no a mano.
  // Solo para pasar a Disponible un equipo vencido: sus fechas nuevas.
  fechaInspeccion: z.string().trim().max(10).optional(),
  fechaVencimiento: z.string().trim().max(10).optional(),
});

// Un solo destinatario: un camión (vehiculoId) O una persona (personalId).
export const asignarEquipoSchema = z
  .object({
    estado: z.literal("asignado"),
    vehiculoId: z.number().int().positive().optional(),
    personalId: z.number().int().positive().optional(),
  })
  .refine((b) => !b.vehiculoId !== !b.personalId, "Elige un camión o una persona (solo uno).");

export const mantenimientoEquipoSchema = z.object({
  estado: z.literal("mantenimiento"),
  comentario: z.string().trim().min(1, "Cuenta qué tiene el equipo."),
});

export const darDeBajaSchema = z.object({
  motivo: z.string().trim().min(1, "Ingresa el motivo de la baja."),
});

// Eliminar definitivamente: el código (o serial) escrito para confirmar.
const MENSAJE_CONFIRMACION = "Escribe el código o serial del equipo para confirmar que se elimina.";
export const eliminarEquipoSchema = z.object(
  { confirmacion: z.string({ message: MENSAJE_CONFIRMACION }).trim().min(1, MENSAJE_CONFIRMACION).max(200, MENSAJE_CONFIRMACION) },
  { message: MENSAJE_CONFIRMACION }
);

// El PATCH /equipos/:id/estado llega con 1 de 3 formas distintas según
// a qué estado se quiere pasar — z.union() prueba las 3 y usa la que
// calce, así el controller no tiene que adivinar a mano cuál validar.
export const patchEstadoEquipoSchema = z.union([
  asignarEquipoSchema,
  mantenimientoEquipoSchema,
  cambiarEstadoSchema,
]);

export const registrarInspeccionSchema = z.object({
  // Opcional: si no llega, "interna" (las externas ya no se registran).
  tipo: z.enum(["interna", "externa"]).optional(),
  fotos: dosFotosSchema,
  // Al aprobar, liberar la asignación (se llegó eligiendo "Disponible").
  dejarDisponible: z.boolean().optional(),
  fechaInspeccion: z.string().refine((v) => !isNaN(Date.parse(v)), "Fecha inválida."),
  // Opcional: con resultado Aprobado y vigencia en el tipo, si no llega
  // se calcula (inspección + N meses). En los demás casos el servicio la
  // exige, como antes.
  fechaVencimiento: z.union([z.string().refine((v) => v === "" || !isNaN(Date.parse(v)), "Fecha inválida."), z.null()]).optional(),
  // Días antes de la próxima inspección para avisar. Si no llega, el
  // equipo conserva el que tenía (15 por defecto).
  diasAnticipacion: z
    .number({ invalid_type_error: "Los días de anticipación deben ser un número." })
    .int("Los días de anticipación deben ser un número entero.")
    .min(1, "Los días de anticipación deben estar entre 1 y 365.")
    .max(365, "Los días de anticipación deben estar entre 1 y 365.")
    .optional(),
  resultado: z.enum(["aprobado", "observado", "rechazado"]),
});

// ---- Vehículos ----
const tipoUnidadSchema = z.enum(["Camioneta", "Camión", "Minivan", "Grúa", "Auto"], { errorMap: () => ({ message: "Tipo de unidad inválido." }) });

export const listarVehiculosQuerySchema = z.object({
  empresa: empresaSchema.optional(),
  tipoUnidad: tipoUnidadSchema.optional(),
  q: z.string().trim().optional(),
});

// ---- Documentos de vehículo ----
const fechaOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || !isNaN(Date.parse(v)), "Fecha inválida.")
  .transform((v) => v || null)
  .nullable()
  .optional();

const camposFechasDocumento = {
  fechaEmision: fechaOpcional,
  fechaVencimiento: fechaOpcional,
  diasAnticipacion: z
    .number({ invalid_type_error: "Los días de anticipación deben ser un número." })
    .int("Los días de anticipación deben ser un número entero.")
    .min(1, "Los días de anticipación deben estar entre 1 y 365.")
    .max(365, "Los días de anticipación deben estar entre 1 y 365.")
    .optional(),
};

function vencimientoNoAnterior(d, ctx, prefijo = []) {
  if (d.fechaEmision && d.fechaVencimiento && new Date(d.fechaVencimiento) < new Date(d.fechaEmision)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [...prefijo, "fechaVencimiento"],
      message: "La fecha de vencimiento no puede ser anterior a la de inspección o emisión.",
    });
  }
}

const documentoVehiculoSchema = z
  .object({
    tipo: z.enum(CLAVES_DOCUMENTO, { errorMap: () => ({ message: "Tipo de documento inválido." }) }),
    ...camposFechasDocumento,
    archivoNombre: z.string().min(1).optional(),
    archivoUrl: z.string().regex(/^\/api\/uploads\/[\w.-]+$/, "Archivo inválido.").optional(),
  })
  .superRefine((d, ctx) => vencimientoNoAnterior(d, ctx));

const listaDocumentosSchema = z.array(documentoVehiculoSchema).superRefine((docs, ctx) => {
  const vistos = new Set();
  docs.forEach((d, i) => {
    if (vistos.has(d.tipo)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [i, "tipo"], message: "No se puede repetir el mismo documento en un vehículo." });
    }
    vistos.add(d.tipo);
  });
});

export const crearVehiculoSchema = z.object({
  placa: z.string().trim().min(1, "Ingresa la placa."),
  tipoUnidad: tipoUnidadSchema,
  empresa: empresaSchema,
  cuadrilla: z.string().trim().optional(),
  documentos: listaDocumentosSchema.default([]),
});

// Sin empresa a propósito — ver el comentario en actualizarVehiculo
// (vehiculos.service.js). `documentos` es la lista COMPLETA de los que
// aplican al tipo de unidad: los que no vengan se quitan, salvo los de
// otro tipo, que nunca se borran. Si no se manda, no se tocan.
// `tipoUnidad`: si no llega, el tipo no cambia. `tipoUnidadAnterior`: el
// que tenía el vehículo al abrir el formulario, para no guardar encima
// del cambio de tipo de otra persona.
export const actualizarVehiculoSchema = z.object({
  placa: z.string().trim().min(1, "Ingresa la placa."),
  tipoUnidad: tipoUnidadSchema.optional(),
  tipoUnidadAnterior: tipoUnidadSchema.optional(),
  cuadrilla: z.string().trim().optional(),
  documentos: listaDocumentosSchema.optional(),
});

// Adjuntar el archivo o corregir fechas de UN documento (desde el
// modal "Documentos"). Funciona también con los del sistema anterior.
export const actualizarDocumentoSchema = z
  .object({
    archivoNombre: z.string().min(1).optional(),
    archivoUrl: z.string().regex(/^\/api\/uploads\/[\w.-]+$/, "Archivo inválido.").optional(),
    ...camposFechasDocumento,
  })
  .superRefine((d, ctx) => vencimientoNoAnterior(d, ctx));
