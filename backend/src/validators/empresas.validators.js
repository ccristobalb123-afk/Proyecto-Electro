import { z } from "zod";
import { db } from "../lib/db.js";
import { rucValido } from "../lib/ruc.js";
import {
  slugValido, textoOpcional, SLUG_MIN, SLUG_MAX, NOMBRE_MIN, NOMBRE_MAX,
  RAZON_SOCIAL_MAX, DOMICILIO_MAX, ACTIVIDAD_MAX,
} from "../lib/empresas.js";

// ---- Slug de una empresa que EXISTE en la base ----
// Reemplaza al antiguo z.enum(["corevex", "electro"]) de todos los
// validadores. La comprobación es asíncrona (una consulta por el índice
// único de slug), por eso validar() y validarQuery() usan safeParseAsync.
// Un slug que no existe da 400, igual que antes daba el enum; si existe
// pero el usuario no tiene acceso, el servicio responde 403 como siempre
// (lib/autorizacionEmpresa.js).
async function existeEmpresa(slug) {
  if (!slugValido(slug)) return false;
  return (await db.empresa.count({ where: { slug } })) > 0;
}

export const empresaSchema = z
  .string({ required_error: "Elige una empresa.", invalid_type_error: "Elige una empresa." })
  .refine(existeEmpresa, "La empresa elegida no existe.");

// ---- Alta y edición (Administración › Empresas, solo SuperAdmin) ----
const opcional = (max, mensaje) =>
  z
    .string()
    .max(max * 2) // tope bruto antes de limpiar espacios; el real va abajo
    .nullable()
    .optional()
    .transform(textoOpcional)
    .refine((v) => v == null || v.length <= max, mensaje);

const camposEmpresa = {
  nombre: z
    .string({ required_error: "Ingresa el nombre de la empresa." })
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .refine((v) => v.length >= NOMBRE_MIN, "Ingresa el nombre de la empresa.")
    .refine((v) => v.length <= NOMBRE_MAX, `El nombre admite hasta ${NOMBRE_MAX} caracteres.`),
  slug: z
    .string({ required_error: "Ingresa el identificador (slug)." })
    .transform((v) => v.trim().toLowerCase())
    .refine(slugValido, `El identificador debe tener de ${SLUG_MIN} a ${SLUG_MAX} caracteres: minúsculas, números y guiones (ej. procesos-productivos).`),
  razonSocial: opcional(RAZON_SOCIAL_MAX, `La razón social admite hasta ${RAZON_SOCIAL_MAX} caracteres.`),
  ruc: z
    .string()
    .max(20)
    .nullable()
    .optional()
    .transform((v) => (v == null ? v : v.replace(/\s+/g, "") || null))
    .refine((v) => v == null || rucValido(v), "El RUC no es válido: revisa los 11 dígitos."),
  domicilio: opcional(DOMICILIO_MAX, `El domicilio admite hasta ${DOMICILIO_MAX} caracteres.`),
  actividadEconomica: opcional(ACTIVIDAD_MAX, `La actividad económica admite hasta ${ACTIVIDAD_MAX} caracteres.`),
};

export const crearEmpresaSchema = z.object(camposEmpresa);
export const actualizarEmpresaSchema = z.object(camposEmpresa);
