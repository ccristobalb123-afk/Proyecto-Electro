// ============================================================
// Entrega de EPP: catálogo de tipos, trabajadores, entregas y datos del
// kardex. Todo se limita a las empresas del usuario (empresasPermitidas),
// igual que RRHH, Operaciones y Finanzas.
// ============================================================
import { Prisma } from "@prisma/client";
import { db } from "../lib/db.js";
import { ApiError, conflicto, sinPermiso, validacionFallida } from "../lib/errors.js";
import { empresasParaFiltro, verificarAccesoEmpresa } from "../lib/autorizacionEmpresa.js";
import { formatearFecha, formatearFechaDia, iniciales } from "../lib/estadoVencimiento.js";
import { resolverRenovacion, idsDeUltimas, estadoEntrega, diaIso } from "../lib/epp.js";
import { MOTIVOS } from "../lib/kardexEpp.js";

const noEncontrada = () => new ApiError(404, "NO_ENCONTRADO", "La entrega no existe.");
const comoFecha = (dia) => (dia ? new Date(`${dia}T00:00:00.000Z`) : null);

// ---------- Catálogo de tipos de EPP (global) ----------

function serializarTipo(t, entregas = 0) {
  return { id: t.id, nombre: t.nombre, vidaUtilMeses: t.vidaUtilMeses, activo: t.activo, entregas };
}

/** Todos los tipos, con cuántas entregas (no eliminadas) tiene cada uno. */
export async function listarTipos() {
  const [tipos, conteos] = await Promise.all([
    db.tipoEpp.findMany({ orderBy: { nombre: "asc" } }),
    db.entregaEpp.groupBy({ by: ["tipoEppId"], where: { eliminadoEn: null }, _count: { _all: true } }),
  ]);
  const porTipo = new Map(conteos.map((c) => [c.tipoEppId, c._count._all]));
  return tipos.map((t) => serializarTipo(t, porTipo.get(t.id) ?? 0));
}

async function nombreRepetido(nombre, excluirId = null) {
  const otro = await db.tipoEpp.findFirst({ where: { nombre: { equals: nombre, mode: "insensitive" }, ...(excluirId ? { id: { not: excluirId } } : {}) } });
  return otro ? conflicto(`Ya existe el EPP «${otro.nombre}».`, "TIPO_EPP_DUPLICADO") : null;
}

function esDuplicado(err) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

export async function crearTipo({ nombre, vidaUtilMeses }) {
  const repetido = await nombreRepetido(nombre);
  if (repetido) throw repetido;
  try {
    return serializarTipo(await db.tipoEpp.create({ data: { nombre, vidaUtilMeses: vidaUtilMeses ?? null } }));
  } catch (err) {
    // Dos altas a la vez con el mismo nombre: el índice sobre lower(nombre) corta la segunda.
    if (esDuplicado(err) || err?.meta?.target?.includes?.("tipos_epp_nombre_lower_key") || /tipos_epp_nombre_lower_key/.test(err?.message)) {
      throw conflicto(`Ya existe el EPP «${nombre}».`, "TIPO_EPP_DUPLICADO");
    }
    throw err;
  }
}

/** Renombrar, cambiar la vida útil o activar/desactivar. No toca las entregas ya registradas. */
export async function actualizarTipo(id, datos) {
  const tipo = await db.tipoEpp.findUnique({ where: { id } });
  if (!tipo) throw new ApiError(404, "NO_ENCONTRADO", "El tipo de EPP no existe.");
  if (datos.nombre !== undefined) {
    const repetido = await nombreRepetido(datos.nombre, id);
    if (repetido) throw repetido;
  }
  try {
    const act = await db.tipoEpp.update({
      where: { id },
      data: { nombre: datos.nombre, vidaUtilMeses: datos.vidaUtilMeses, activo: datos.activo },
    });
    const entregas = await db.entregaEpp.count({ where: { tipoEppId: id, eliminadoEn: null } });
    return serializarTipo(act, entregas);
  } catch (err) {
    if (esDuplicado(err) || /tipos_epp_nombre_lower_key/.test(err?.message)) throw conflicto(`Ya existe el EPP «${datos.nombre}».`, "TIPO_EPP_DUPLICADO");
    throw err;
  }
}

/** Solo si nunca se usó (ni en entregas eliminadas, que siguen en la auditoría). */
export async function eliminarTipo(id) {
  const tipo = await db.tipoEpp.findUnique({ where: { id } });
  if (!tipo) throw new ApiError(404, "NO_ENCONTRADO", "El tipo de EPP no existe.");
  const usos = await db.entregaEpp.count({ where: { tipoEppId: id } });
  if (usos > 0) {
    throw conflicto(
      `No se puede eliminar «${tipo.nombre}»: tiene ${usos} ${usos === 1 ? "entrega registrada" : "entregas registradas"}. Desactívalo para que no se use en entregas nuevas.`,
      "TIPO_EPP_EN_USO"
    );
  }
  await db.tipoEpp.delete({ where: { id } });
  return { ok: true };
}

// ---------- Trabajadores ----------

/**
 * Personal que se puede elegir en una entrega: con contrato o con vínculo
 * (alta desde EPP) en alguna empresa del usuario. `empresas`: en cuáles
 * de las suyas está.
 */
export async function listarPersonal({ q }, empresasPermitidas) {
  const enEmpresa = { empresa: { slug: { in: empresasPermitidas } } };
  const personal = await db.personal.findMany({
    where: {
      OR: [{ contratos: { some: enEmpresa } }, { empresasVinculo: { some: enEmpresa } }],
      ...(q ? { AND: [{ OR: [{ nombre: { contains: q, mode: "insensitive" } }, { dni: { contains: q } }] }] } : {}),
    },
    include: {
      contratos: { where: enEmpresa, select: { empresa: { select: { slug: true } } } },
      empresasVinculo: { where: enEmpresa, select: { empresa: { select: { slug: true } } } },
    },
    orderBy: { nombre: "asc" },
  });
  return personal.map((p) => ({
    id: p.id,
    dni: p.dni,
    nombre: p.nombre,
    empresas: [...new Set([...p.contratos, ...p.empresasVinculo].map((x) => x.empresa.slug))],
  }));
}

async function vinculadoA(tx, personalId, empresaId) {
  const [contratos, vinculos] = await Promise.all([
    tx.contrato.count({ where: { personalId, empresaId } }),
    tx.personalEmpresa.count({ where: { personalId, empresaId } }),
  ]);
  return contratos + vinculos > 0;
}

/**
 * La persona de la entrega, por DNI:
 *   - ya está en la empresa (contrato o vínculo): se usa tal cual;
 *   - existe pero no está en esta empresa: con `nombre` (alta en el
 *     momento) se la vincula; su nombre registrado NO se cambia (puede
 *     ser personal de otra empresa) y se avisa si el escrito es distinto;
 *   - no existe: con `nombre`, se crea y se vincula.
 * El vínculo no es un contrato: RRHH no lo ve ni genera avisos.
 */
async function resolverTrabajador(tx, { dni, nombre }, empresa) {
  const existente = await tx.personal.findUnique({ where: { dni } });
  if (existente) {
    if (await vinculadoA(tx, existente.id, empresa.id)) return { personal: existente };
    if (nombre === undefined) {
      throw validacionFallida(`El trabajador con DNI ${dni} no está registrado en ${empresa.nombre}. Regístralo con su nombre.`);
    }
    await tx.personalEmpresa.create({ data: { personalId: existente.id, empresaId: empresa.id } });
    const aviso = existente.nombre.toLowerCase() !== nombre.toLowerCase() ? `El DNI ${dni} ya estaba registrado como «${existente.nombre}»: se usó ese nombre.` : null;
    return { personal: existente, aviso };
  }
  if (nombre === undefined) throw validacionFallida(`No hay ningún trabajador con DNI ${dni}. Regístralo con su nombre.`);
  const personal = await tx.personal.create({ data: { dni, nombre } });
  await tx.personalEmpresa.create({ data: { personalId: personal.id, empresaId: empresa.id } });
  return { personal };
}

// ---------- Entregas ----------

const INCLUIR = {
  empresa: true,
  personal: true,
  tipoEpp: true,
  creadoPor: { select: { nombre: true } },
  actualizadoPor: { select: { nombre: true } },
};

function serializarEntrega(e, ultimas) {
  const fechaEntrega = diaIso(e.fechaEntrega);
  const fechaRenovacion = diaIso(e.fechaRenovacion);
  const ultima = ultimas.has(e.id);
  return {
    id: e.id,
    empresa: e.empresa.slug,
    personalId: e.personalId,
    trabajador: e.personal.nombre,
    dni: e.personal.dni,
    iniciales: iniciales(e.personal.nombre),
    tipoEppId: e.tipoEppId,
    tipo: e.tipoEpp.nombre,
    tipoActivo: e.tipoEpp.activo,
    vidaUtilMeses: e.tipoEpp.vidaUtilMeses,
    cantidad: e.cantidad,
    motivo: e.motivo,
    motivoLetra: MOTIVOS[e.motivo].letra,
    motivoTexto: MOTIVOS[e.motivo].texto,
    fechaEntrega,
    entrega: formatearFechaDia(e.fechaEntrega),
    fechaRenovacion,
    renovacion: e.fechaRenovacion ? formatearFechaDia(e.fechaRenovacion) : null,
    renovacionManual: e.renovacionManual,
    comentario: e.comentario,
    ultima,
    estado: estadoEntrega(e, ultima),
    registradoPor: e.creadoPor?.nombre ?? null,
    registradoEn: formatearFecha(e.creadoEn),
    editadoPor: e.actualizadoEn ? (e.actualizadoPor?.nombre ?? null) : null,
    editadoEn: e.actualizadoEn ? formatearFecha(e.actualizadoEn) : null,
  };
}

/** Ids de las últimas entregas de cada dotación en estas empresas (para el estado). */
async function ultimasEn(empresaIds) {
  const todas = await db.entregaEpp.findMany({
    where: { eliminadoEn: null, empresaId: { in: empresaIds } },
    select: { id: true, personalId: true, tipoEppId: true, empresaId: true, fechaEntrega: true },
  });
  return idsDeUltimas(todas);
}

function filtroEntregas({ tipo, motivo, desde, hasta, q }, empresasFiltro) {
  return {
    eliminadoEn: null,
    empresa: { slug: { in: empresasFiltro } },
    ...(tipo ? { tipoEppId: tipo } : {}),
    ...(motivo ? { motivo } : {}),
    ...(desde || hasta ? { fechaEntrega: { ...(desde ? { gte: comoFecha(desde) } : {}), ...(hasta ? { lte: comoFecha(hasta) } : {}) } } : {}),
    ...(q ? { personal: { OR: [{ nombre: { contains: q, mode: "insensitive" } }, { dni: { contains: q } }] } } : {}),
  };
}

/** Entregas (sin las eliminadas), la más reciente primero. */
export async function listarEntregas(filtros, empresasPermitidas) {
  const empresasFiltro = empresasParaFiltro(filtros.empresa, empresasPermitidas);
  const empresas = await db.empresa.findMany({ where: { slug: { in: empresasFiltro } }, select: { id: true } });
  const [entregas, ultimas] = await Promise.all([
    db.entregaEpp.findMany({ where: filtroEntregas(filtros, empresasFiltro), include: INCLUIR, orderBy: [{ fechaEntrega: "desc" }, { id: "desc" }] }),
    ultimasEn(empresas.map((e) => e.id)),
  ]);
  const lista = entregas.map((e) => serializarEntrega(e, ultimas));
  return filtros.estado ? lista.filter((e) => e.estado === filtros.estado) : lista;
}

async function buscarEmpresa(slug, empresasPermitidas) {
  verificarAccesoEmpresa(slug, empresasPermitidas);
  const empresa = await db.empresa.findUnique({ where: { slug } });
  if (!empresa) throw validacionFallida("La empresa elegida no existe.");
  return empresa;
}

async function buscarEntrega(id, empresasPermitidas) {
  const entrega = await db.entregaEpp.findUnique({ where: { id }, include: { empresa: true } });
  if (!entrega || entrega.eliminadoEn) throw noEncontrada();
  if (!empresasPermitidas.includes(entrega.empresa.slug)) throw sinPermiso();
  return entrega;
}

/** Valida tipo y fechas, y arma los datos que se guardan. */
async function datosAGuardar(tx, datos, { tipoAnteriorId = null } = {}) {
  const tipo = await tx.tipoEpp.findUnique({ where: { id: datos.tipoEppId } });
  if (!tipo) throw validacionFallida("El EPP elegido no existe.");
  // Un tipo desactivado no se usa en entregas nuevas; una entrega que ya
  // lo tenía se puede seguir editando.
  if (!tipo.activo && tipo.id !== tipoAnteriorId) throw validacionFallida(`«${tipo.nombre}» está desactivado: no se registran entregas nuevas de ese EPP.`);
  const r = resolverRenovacion({ fechaEntrega: datos.fechaEntrega, fechaRenovacion: datos.fechaRenovacion, vidaUtilMeses: tipo.vidaUtilMeses });
  if (r.error) throw validacionFallida(r.error);
  return {
    tipoEppId: tipo.id,
    cantidad: datos.cantidad,
    motivo: datos.motivo,
    fechaEntrega: comoFecha(datos.fechaEntrega),
    fechaRenovacion: comoFecha(r.fechaRenovacion),
    renovacionManual: r.manual,
    comentario: datos.comentario ?? null,
  };
}

async function serializarUna(id) {
  const e = await db.entregaEpp.findUnique({ where: { id }, include: INCLUIR });
  return serializarEntrega(e, await ultimasEn([e.empresaId]));
}

export async function crearEntrega(datos, empresasPermitidas, usuarioId) {
  const empresa = await buscarEmpresa(datos.empresa, empresasPermitidas);
  const { id, aviso } = await db.$transaction(async (tx) => {
    const { personal, aviso } = await resolverTrabajador(tx, datos, empresa);
    const guardar = await datosAGuardar(tx, datos);
    const creada = await tx.entregaEpp.create({ data: { ...guardar, empresaId: empresa.id, personalId: personal.id, creadoPorId: usuarioId } });
    return { id: creada.id, aviso };
  });
  return { ...(await serializarUna(id)), ...(aviso ? { aviso } : {}) };
}

export async function actualizarEntrega(id, datos, empresasPermitidas, usuarioId) {
  const anterior = await buscarEntrega(id, empresasPermitidas);
  const empresa = await buscarEmpresa(datos.empresa, empresasPermitidas);
  const { aviso } = await db.$transaction(async (tx) => {
    const { personal, aviso } = await resolverTrabajador(tx, datos, empresa);
    const guardar = await datosAGuardar(tx, datos, { tipoAnteriorId: anterior.tipoEppId });
    await tx.entregaEpp.update({
      where: { id },
      data: { ...guardar, empresaId: empresa.id, personalId: personal.id, actualizadoPorId: usuarioId, actualizadoEn: new Date() },
    });
    return { aviso };
  });
  return { ...(await serializarUna(id)), ...(aviso ? { aviso } : {}) };
}

/** Borrado lógico: queda quién y cuándo; deja de verse y de avisar. */
export async function eliminarEntrega(id, empresasPermitidas, usuarioId) {
  await buscarEntrega(id, empresasPermitidas);
  await db.entregaEpp.update({ where: { id }, data: { eliminadoEn: new Date(), eliminadoPorId: usuarioId } });
  return { ok: true };
}

// ---------- Kardex ----------

/**
 * Datos del kardex de UNA empresa: un grupo por tipo de EPP con sus
 * entregas en orden de fecha (la más antigua arriba, como se llena el
 * formato en papel). Sin `tipos`, todos los tipos con entregas; un tipo
 * pedido sin entregas sale con el formato vacío (para imprimirlo).
 */
export async function datosKardex(filtros, empresasPermitidas) {
  const empresa = await buscarEmpresa(filtros.empresa, empresasPermitidas);
  let personal = null;
  if (filtros.personal) {
    personal = await db.personal.findUnique({ where: { id: filtros.personal } });
    if (!personal) throw new ApiError(404, "NO_ENCONTRADO", "El trabajador no existe.");
  }
  const where = {
    ...filtroEntregas({ ...filtros, tipo: undefined }, [empresa.slug]),
    ...(filtros.tipos ? { tipoEppId: { in: filtros.tipos } } : {}),
    ...(personal ? { personalId: personal.id } : {}),
  };
  const entregas = await db.entregaEpp.findMany({ where, include: { personal: true, tipoEpp: true }, orderBy: [{ fechaEntrega: "asc" }, { id: "asc" }] });

  const grupos = new Map();
  if (filtros.tipos && !personal) {
    const tipos = await db.tipoEpp.findMany({ where: { id: { in: filtros.tipos } } });
    if (tipos.length !== filtros.tipos.length) throw validacionFallida("Alguno de los EPP elegidos no existe.");
    for (const t of tipos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))) grupos.set(t.id, { titulo: t.nombre, entregas: [] });
  }
  for (const e of entregas) {
    if (!grupos.has(e.tipoEppId)) grupos.set(e.tipoEppId, { titulo: e.tipoEpp.nombre, entregas: [] });
    grupos.get(e.tipoEppId).entregas.push({
      trabajador: e.personal.nombre,
      dni: e.personal.dni,
      cantidad: e.cantidad,
      motivo: e.motivo,
      fechaEntrega: diaIso(e.fechaEntrega),
      fechaRenovacion: diaIso(e.fechaRenovacion),
      comentario: e.comentario,
    });
  }
  const lista = [...grupos.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));
  if (lista.length === 0) throw new ApiError(404, "SIN_ENTREGAS", "No hay entregas para descargar con esos filtros.");
  return { empresa, personal, grupos: lista };
}
