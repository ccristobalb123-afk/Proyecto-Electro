import { z } from "zod";
import { empresaSchema } from "./empresas.validators.js";

const ESTADOS = ["vigente", "porvencer", "vencido", "renovado", "terminado"];
const fechaSchema = z.string().refine((v) => !isNaN(Date.parse(v)), "Fecha inválida.");
const dniSchema = z
  .string()
  .trim()
  .regex(/^\d{8}$/, "El DNI debe tener 8 dígitos.");

export const listarConFiltrosQuerySchema = z.object({
  empresa: empresaSchema.optional(),
  estado: z.enum(ESTADOS).optional(),
  q: z.string().trim().optional(),
});

export const crearContratoSchema = z
  .object({
    dni: dniSchema,
    trabajador: z.string().trim().min(2, "Ingresa el nombre del trabajador."),
    empresa: empresaSchema,
    tipo: z.enum(["Plazo fijo", "Indefinido"]),
    fechaInicio: fechaSchema,
    fechaFin: fechaSchema,
    diasAnticipacion: z.number().int().positive().optional(),
    archivoNombre: z.string().optional(),
    archivoUrl: z.string().optional(),
  })
  .refine((datos) => new Date(datos.fechaFin) >= new Date(datos.fechaInicio), {
    message: "La fecha de fin no puede ser anterior a la fecha de inicio.",
    path: ["fechaFin"],
  });

export const adjuntarArchivoSchema = z.object({
  archivoNombre: z.string().min(1, "Falta el nombre del archivo."),
  archivoUrl: z.string().min(1, "Falta la URL del archivo."),
});

export const crearCursoSchema = z
  .object({
    // Quién: personalId desde la ficha de la persona, o dni desde el
    // selector de "Nuevo registro". Al editar no hace falta ninguno.
    personalId: z.number().int().positive().optional(),
    dni: dniSchema.optional(),
    // Opcional: si el trabajador tiene contrato en una sola empresa, el
    // backend la asigna. Solo hace falta cuando tiene contrato en varias.
    empresa: empresaSchema.optional(),
    // "Fotocheck" ya no se registra (los anteriores se conservan).
    tipo: z.enum(["Curso", "EMO"], { errorMap: () => ({ message: "Elige Curso o EMO." }) }),
    fechaInicio: fechaSchema,
    fechaVencimiento: fechaSchema,
    // Solo tipo Curso (el servicio los exige ahí y los ignora en EMO).
    codigoCurso: z.string().trim().max(30, "El código del curso admite hasta 30 caracteres.").optional().nullable(),
    nombreCurso: z.string().trim().max(120, "El nombre del curso admite hasta 120 caracteres.").optional().nullable(),
    diasAnticipacion: z.number().int().positive().optional(),
    // Opcional: Curso y EMO se pueden guardar sin documento.
    archivoNombre: z.string().optional(),
    archivoUrl: z.string().optional(),
  })
  .refine((datos) => new Date(datos.fechaVencimiento) >= new Date(datos.fechaInicio), {
    message: "La fecha de vencimiento no puede ser anterior a la fecha de inicio.",
    path: ["fechaVencimiento"],
  });

export const listarPersonalQuerySchema = z.object({
  q: z.string().trim().optional(),
});
