import { z } from "zod";
import { empresaSchema } from "./empresas.validators.js";
import { esDiaValido } from "../lib/vigenciaInspeccion.js";
import { textoOpcional } from "../lib/empresas.js";
import {
  VIDA_UTIL_MIN, VIDA_UTIL_MAX, CANTIDAD_MAX, NOMBRE_TIPO_MIN, NOMBRE_TIPO_MAX, COMENTARIO_MAX, MOTIVOS_EPP, ESTADOS_EPP,
} from "../lib/epp.js";

const dia = (campo) => z.string().refine(esDiaValido, `${campo}: fecha inválida.`);
const dni = z
  .string({ required_error: "Ingresa el DNI del trabajador." })
  .trim()
  .regex(/^\d{8}$/, "El DNI debe tener 8 dígitos.");
const entero = (mensaje) => z.coerce.number({ invalid_type_error: mensaje }).int(mensaje).positive(mensaje);

// ---- Catálogo de tipos de EPP ----
const nombreTipo = z
  .string({ required_error: "Ingresa el nombre del EPP." })
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .refine((v) => v.length >= NOMBRE_TIPO_MIN, "Ingresa el nombre del EPP.")
  .refine((v) => v.length <= NOMBRE_TIPO_MAX, `El nombre admite hasta ${NOMBRE_TIPO_MAX} caracteres.`);
const vidaUtil = z
  .number({ invalid_type_error: "La vida útil debe ser un número de meses." })
  .int("La vida útil debe ser un número entero de meses.")
  .min(VIDA_UTIL_MIN, `La vida útil va de ${VIDA_UTIL_MIN} a ${VIDA_UTIL_MAX} meses.`)
  .max(VIDA_UTIL_MAX, `La vida útil va de ${VIDA_UTIL_MIN} a ${VIDA_UTIL_MAX} meses.`)
  .nullable();

export const crearTipoEppSchema = z.object({ nombre: nombreTipo, vidaUtilMeses: vidaUtil.optional() });
export const actualizarTipoEppSchema = z
  .object({ nombre: nombreTipo.optional(), vidaUtilMeses: vidaUtil.optional(), activo: z.boolean().optional() })
  .refine((d) => Object.values(d).some((v) => v !== undefined), "No hay cambios que guardar.");

// ---- Entregas ----
export const entregaSchema = z.object({
  empresa: empresaSchema,
  // Quién: su DNI. `nombre` solo al dar de alta a alguien en el momento
  // (si el DNI ya existe, se usa la persona registrada con su nombre).
  dni,
  nombre: z
    .string()
    .max(240)
    .optional()
    .transform((v) => (v === undefined ? undefined : v.trim().replace(/\s+/g, " ")))
    .refine((v) => v === undefined || (v.length >= 2 && v.length <= 120), "Ingresa el nombre completo del trabajador (hasta 120 caracteres)."),
  tipoEppId: z.number({ required_error: "Elige el EPP.", invalid_type_error: "Elige el EPP." }).int().positive("Elige el EPP."),
  cantidad: z
    .number({ required_error: "Ingresa la cantidad.", invalid_type_error: "La cantidad debe ser un número." })
    .int("La cantidad debe ser un número entero.")
    .min(1, `La cantidad va de 1 a ${CANTIDAD_MAX}.`)
    .max(CANTIDAD_MAX, `La cantidad va de 1 a ${CANTIDAD_MAX}.`),
  motivo: z.enum(MOTIVOS_EPP, { errorMap: () => ({ message: "Elige el motivo de entrega." }) }),
  fechaEntrega: dia("Fecha de entrega"),
  // undefined = calcularla con la vida útil; null = no se renueva.
  fechaRenovacion: dia("Fecha de renovación").nullable().optional(),
  comentario: z
    .string()
    .max(COMENTARIO_MAX * 2)
    .nullable()
    .optional()
    .transform(textoOpcional)
    .refine((v) => v == null || v.length <= COMENTARIO_MAX, `El comentario admite hasta ${COMENTARIO_MAX} caracteres.`),
});

// ---- Listado y kardex (query) ----
const filtros = {
  empresa: empresaSchema.optional(),
  tipo: entero("Tipo de EPP inválido.").optional(),
  motivo: z.enum(MOTIVOS_EPP, { errorMap: () => ({ message: "Motivo inválido." }) }).optional(),
  desde: dia("Desde").optional(),
  hasta: dia("Hasta").optional(),
  q: z.string().trim().max(120).optional(),
};
const rangoValido = (d) => !d.desde || !d.hasta || d.desde <= d.hasta;
const RANGO = { message: "La fecha «desde» no puede ser posterior a «hasta».", path: ["desde"] };

export const listarEntregasQuerySchema = z
  .object({ ...filtros, estado: z.enum(ESTADOS_EPP, { errorMap: () => ({ message: "Estado inválido." }) }).optional() })
  .refine(rangoValido, RANGO);

export const kardexQuerySchema = z
  .object({
    ...filtros,
    // El kardex es siempre de UNA empresa (su cabecera es la de esa empresa).
    empresa: empresaSchema,
    // "3,5,8": una hoja (o más) por tipo; sin tipos, todos los que tengan entregas.
    tipos: z
      .string()
      .regex(/^\d+(,\d+){0,49}$/, "Tipos de EPP inválidos.")
      .transform((v) => [...new Set(v.split(",").map(Number))])
      .optional(),
    // Kardex de un trabajador: sus entregas, una hoja por tipo.
    personal: entero("Trabajador inválido.").optional(),
  })
  .refine(rangoValido, RANGO);

export const listarPersonalEppQuerySchema = z.object({ q: z.string().trim().max(120).optional() });
