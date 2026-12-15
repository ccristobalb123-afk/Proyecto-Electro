import { db } from "../lib/db.js";
import { ApiError, conflicto } from "../lib/errors.js";

// Orden de alta (id): el frontend reparte los colores de las etiquetas en
// este orden, así CorevexSAC (1) y ElectroSAC (2) conservan los suyos.
const ORDEN = { id: "asc" };

/**
 * Lista para cualquier usuario con sesión: todas las empresas (los colores
 * dependen de la posición en la lista completa), marcando a cuáles tiene
 * acceso. Los selectores y filtros del frontend usan solo las permitidas.
 * Sin datos fiscales: esos son para Administración › Empresas.
 */
export async function listarEmpresas(empresasPermitidas) {
  const empresas = await db.empresa.findMany({ orderBy: ORDEN, select: { id: true, slug: true, nombre: true } });
  return empresas.map((e) => ({ ...e, permitida: empresasPermitidas.includes(e.slug) }));
}

function serializarAdmin(e) {
  return {
    id: e.id,
    slug: e.slug,
    nombre: e.nombre,
    razonSocial: e.razonSocial,
    ruc: e.ruc,
    domicilio: e.domicilio,
    actividadEconomica: e.actividadEconomica,
    usuarios: e._count?.usuarios ?? 0,
    creadoEn: e.creadoEn,
    actualizadoEn: e.actualizadoEn,
  };
}

const INCLUDE_ADMIN = { _count: { select: { usuarios: true } } };

/** Administración › Empresas (solo SuperAdmin; lo exige la ruta). */
export async function listarEmpresasAdmin() {
  const empresas = await db.empresa.findMany({ orderBy: ORDEN, include: INCLUDE_ADMIN });
  return empresas.map(serializarAdmin);
}

// Nombre (sin distinguir mayúsculas), slug y RUC no se repiten. Se revisa
// antes para dar un mensaje claro; el índice único de la base es la red
// de seguridad si dos altas llegan a la vez (ver traducirUnico).
async function verificarLibres({ nombre, slug, ruc }, excluirId = null) {
  const otro = { id: { not: excluirId ?? -1 } };
  if (await db.empresa.findFirst({ where: { ...otro, nombre: { equals: nombre, mode: "insensitive" } } })) {
    throw conflicto(`Ya existe una empresa llamada «${nombre}».`, "EMPRESA_DUPLICADA");
  }
  if (await db.empresa.findFirst({ where: { ...otro, slug } })) {
    throw conflicto(`El identificador «${slug}» ya lo usa otra empresa.`, "EMPRESA_DUPLICADA");
  }
  if (ruc && (await db.empresa.findFirst({ where: { ...otro, ruc } }))) {
    throw conflicto(`El RUC ${ruc} ya está registrado en otra empresa.`, "EMPRESA_DUPLICADA");
  }
}

function traducirUnico(err) {
  if (err?.code === "P2002") return conflicto("Ya existe otra empresa con ese nombre, identificador o RUC.", "EMPRESA_DUPLICADA");
  return err;
}

function datosEmpresa({ nombre, slug, razonSocial, ruc, domicilio, actividadEconomica }) {
  return { nombre, slug, razonSocial: razonSocial ?? null, ruc: ruc ?? null, domicilio: domicilio ?? null, actividadEconomica: actividadEconomica ?? null };
}

/**
 * Alta de empresa. Quien la crea (un SuperAdmin) recibe acceso a ella en
 * el acto: si no, no podría verla en filtros ni registrarle nada hasta
 * editarse a sí mismo en Usuarios. Los demás usuarios no cambian.
 */
export async function crearEmpresa(datos, solicitanteId) {
  await verificarLibres(datos);
  try {
    const creada = await db.$transaction(async (tx) => {
      const empresa = await tx.empresa.create({ data: datosEmpresa(datos) });
      await tx.usuarioEmpresa.create({ data: { usuarioId: solicitanteId, empresaId: empresa.id } });
      return tx.empresa.findUnique({ where: { id: empresa.id }, include: INCLUDE_ADMIN });
    });
    return serializarAdmin(creada);
  } catch (err) {
    throw traducirUnico(err);
  }
}

/**
 * Edición. Cambiar el slug no toca ningún registro (todo se enlaza por id),
 * pero los enlaces guardados con ?empresa=<slug anterior> dejan de filtrar:
 * la pantalla lo advierte antes de guardar.
 */
export async function actualizarEmpresa(id, datos) {
  const existente = await db.empresa.findUnique({ where: { id } });
  if (!existente) throw new ApiError(404, "NO_ENCONTRADO", "La empresa no existe.");
  await verificarLibres(datos, id);
  try {
    const actualizada = await db.empresa.update({ where: { id }, data: datosEmpresa(datos), include: INCLUDE_ADMIN });
    return serializarAdmin(actualizada);
  } catch (err) {
    throw traducirUnico(err);
  }
}
