import { db } from "../lib/db.js";
import { formatearFecha } from "../lib/estadoVencimiento.js";
import { ApiError, validacionFallida, sinPermiso, conflicto } from "../lib/errors.js";
import { verificarAccesoEmpresa } from "../lib/autorizacionEmpresa.js";
import { borrarArchivoSiHuerfano } from "../lib/archivos.js";
import { registrarEventoAuditoria } from "../lib/seguridad.js";
import { CLAVES_DOCUMENTO, correspondeAlTipo, infoDocumento, nombreDocumento, estadoDocumento } from "../lib/documentosVehiculo.js";

const TIPO_A_ENUM = { Camioneta: "CAMIONETA", "Camión": "CAMION", Minivan: "MINIVAN", "Grúa": "GRUA", Auto: "AUTO" };
export const ENUM_A_TIPO = { CAMIONETA: "Camioneta", CAMION: "Camión", MINIVAN: "Minivan", GRUA: "Grúa", AUTO: "Auto" };

const INCLUDE = { empresaDuena: true, empresaUso: true, documentos: true };

const aFechaIso = (fecha) => (fecha ? new Date(fecha).toISOString().slice(0, 10) : null);
const aFecha = (texto) => (texto ? new Date(texto) : null);

function serializarDocumento(doc) {
  const { dias, estado } = estadoDocumento(doc);
  return {
    id: doc.id,
    tipo: doc.tipoDocumento, // clave del catálogo; null = sistema anterior
    nombre: nombreDocumento(doc),
    legado: !doc.tipoDocumento,
    vence: doc.tipoDocumento ? infoDocumento(doc.tipoDocumento).vence : true,
    fechaEmision: aFechaIso(doc.fechaEmision),
    fechaVencimiento: aFechaIso(doc.fechaVencimiento),
    diasAnticipacion: doc.diasAnticipacion,
    dias,
    estado, // vigente | porvencer | vencido | sinfecha | novence
    archivo: !!doc.archivoUrl,
    ...(doc.archivoNombre ? { archivoNombre: doc.archivoNombre } : {}),
    ...(doc.archivoUrl ? { archivoUrl: doc.archivoUrl } : {}),
  };
}

const ordenCatalogo = (doc) => CLAVES_DOCUMENTO.indexOf(doc.tipoDocumento);

function serializar(vehiculo) {
  const delCatalogo = vehiculo.documentos.filter((d) => d.tipoDocumento).sort((a, b) => ordenCatalogo(a) - ordenCatalogo(b));
  const corresponde = (d) => correspondeAlTipo(d.tipoDocumento, vehiculo.tipoUnidad);
  const anteriores = vehiculo.documentos.filter((d) => !d.tipoDocumento).sort((a, b) => a.id - b.id);
  return {
    id: vehiculo.id,
    placa: vehiculo.placa,
    tipoUnidad: ENUM_A_TIPO[vehiculo.tipoUnidad],
    "empresaDueña": vehiculo.empresaDuena.slug,
    empresaUso: vehiculo.empresaUso.slug,
    cuadrilla: vehiculo.cuadrilla,
    // Solo los documentos que se marcaron como aplicables.
    documentos: delCatalogo.filter(corresponde).map(serializarDocumento),
    // Los que tenía con otro tipo de unidad y no corresponden al actual
    // (ej. el Brazo Hidráulico si dejó de ser grúa): se conservan aparte.
    documentosOtroTipo: delCatalogo.filter((d) => !corresponde(d)).map(serializarDocumento),
    // Del sistema anterior sin equivalente en el catálogo (ej. "Permiso
    // de operación"): se muestran aparte, con su archivo si lo tienen.
    documentosAnteriores: anteriores.map(serializarDocumento),
  };
}

// Brazo Hidráulico y Canastilla son de grúas: solo se agregan o modifican en una grúa.
function validarDocumentosParaUnidad(tipoUnidadEnum, documentos) {
  for (const d of documentos) {
    if (!correspondeAlTipo(d.tipo, tipoUnidadEnum)) {
      throw validacionFallida(`El documento "${infoDocumento(d.tipo).nombre}" solo aplica a grúas.`);
    }
  }
}

function datosDocumento(d, existente) {
  return {
    fechaEmision: aFecha(d.fechaEmision),
    fechaVencimiento: aFecha(d.fechaVencimiento),
    diasAnticipacion: d.diasAnticipacion ?? existente?.diasAnticipacion ?? 30,
    // El archivo solo se reemplaza si llegó uno nuevo.
    ...(d.archivoUrl ? { archivoUrl: d.archivoUrl, archivoNombre: d.archivoNombre || "documento" } : {}),
  };
}

// Un camión puede ser DUEÑO de una empresa pero estar en USO de la
// otra (ej. DEF-456 del seed: dueña ElectroSAC, en uso por CorevexSAC)
// — por eso el acceso se concede si el usuario pertenece a
// CUALQUIERA de las dos, no solo a la dueña.
function tieneAccesoAlVehiculo(vehiculo, empresasPermitidas) {
  return empresasPermitidas.includes(vehiculo.empresaDuena.slug) || empresasPermitidas.includes(vehiculo.empresaUso.slug);
}

async function buscarVehiculo(vehiculoId, empresasPermitidas) {
  const vehiculo = await db.vehiculo.findUnique({ where: { id: vehiculoId }, include: INCLUDE });
  if (!vehiculo) throw new ApiError(404, "NO_ENCONTRADO", "El vehículo no existe.");
  if (!tieneAccesoAlVehiculo(vehiculo, empresasPermitidas)) throw sinPermiso();
  return vehiculo;
}

export async function listarVehiculos({ empresa, tipoUnidad, q }, empresasPermitidas) {
  if (empresa && !empresasPermitidas.includes(empresa)) throw sinPermiso();

  // Sin filtro explícito: solo camiones donde el usuario tiene algo que
  // ver, ya sea porque su empresa es la dueña o porque lo usa.
  const filtroEmpresa = empresa
    ? { OR: [{ empresaDuena: { slug: empresa } }, { empresaUso: { slug: empresa } }] }
    : { OR: [{ empresaDuena: { slug: { in: empresasPermitidas } } }, { empresaUso: { slug: { in: empresasPermitidas } } }] };

  const vehiculos = await db.vehiculo.findMany({
    where: {
      ...filtroEmpresa,
      ...(tipoUnidad ? { tipoUnidad: TIPO_A_ENUM[tipoUnidad] } : {}),
      ...(q ? { placa: { contains: q, mode: "insensitive" } } : {}),
    },
    include: INCLUDE,
    orderBy: { creadoEn: "desc" },
  });
  return vehiculos.map(serializar);
}

export async function crearVehiculo({ placa, tipoUnidad, empresa, cuadrilla, documentos = [] }, empresasPermitidas, usuarioId) {
  verificarAccesoEmpresa(empresa, empresasPermitidas);

  const placaLimpia = placa.trim().toUpperCase();
  const yaExiste = await db.vehiculo.findUnique({ where: { placa: placaLimpia } });
  if (yaExiste) throw new ApiError(409, "PLACA_DUPLICADA", "Ya existe un vehículo con esa placa.");

  const empresaRow = await db.empresa.findUnique({ where: { slug: empresa } });
  if (!empresaRow) throw validacionFallida("Empresa inválida.");

  validarDocumentosParaUnidad(TIPO_A_ENUM[tipoUnidad], documentos);

  const nuevo = await db.$transaction(async (tx) => {
    const creado = await tx.vehiculo.create({
      data: {
        placa: placaLimpia,
        tipoUnidad: TIPO_A_ENUM[tipoUnidad],
        empresaDuenaId: empresaRow.id,
        empresaUsoId: empresaRow.id,
        cuadrilla: cuadrilla || null,
        // Solo los documentos que se marcaron como aplicables — antes se
        // creaban siempre 5 "base" vacíos, apliquen o no al vehículo.
        documentos: {
          create: documentos.map((d) => ({ tipoDocumento: d.tipo, tipo: infoDocumento(d.tipo).nombre, ...datosDocumento(d) })),
        },
      },
      include: INCLUDE,
    });
    await tx.historialVehiculo.create({ data: { vehiculoId: creado.id, titulo: "Registrado en el sistema", usuarioId } });
    return creado;
  });

  return serializar(nuevo);
}

// El documento se identifica por su id real (una fila de
// DocumentoVehiculo), no por posición en el array — la posición puede
// cambiar de orden, el id nunca.
export async function actualizarDocumento(vehiculoId, documentoId, datos, empresasPermitidas) {
  const { tipoUnidad } = await buscarVehiculo(vehiculoId, empresasPermitidas);

  const documento = await db.documentoVehiculo.findUnique({ where: { id: documentoId } });
  if (!documento || documento.vehiculoId !== vehiculoId) {
    throw new ApiError(404, "NO_ENCONTRADO", "Ese documento no existe para este vehículo.");
  }

  // Los de otro tipo de unidad se conservan solo para consulta.
  if (documento.tipoDocumento && !correspondeAlTipo(documento.tipoDocumento, tipoUnidad)) {
    throw validacionFallida(`El documento "${nombreDocumento(documento)}" no corresponde al tipo actual del vehículo (${ENUM_A_TIPO[tipoUnidad]}): solo se puede ver.`);
  }

  // Lo que no llega se conserva; la coherencia de fechas se revisa con
  // el resultado final (ej. solo se cambia el vencimiento).
  const emision = datos.fechaEmision !== undefined ? aFecha(datos.fechaEmision) : documento.fechaEmision;
  const vencimiento = datos.fechaVencimiento !== undefined ? aFecha(datos.fechaVencimiento) : documento.fechaVencimiento;
  if (emision && vencimiento && vencimiento < emision) {
    throw validacionFallida("La fecha de vencimiento no puede ser anterior a la de inspección o emisión.");
  }

  await db.documentoVehiculo.update({
    where: { id: documentoId },
    data: {
      ...(datos.archivoUrl ? { archivoUrl: datos.archivoUrl, archivoNombre: datos.archivoNombre || "documento" } : {}),
      ...(datos.fechaEmision !== undefined ? { fechaEmision: emision } : {}),
      ...(datos.fechaVencimiento !== undefined ? { fechaVencimiento: vencimiento } : {}),
      ...(datos.diasAnticipacion !== undefined ? { diasAnticipacion: datos.diasAnticipacion } : {}),
    },
  });
  // Si se reemplazó el archivo, el anterior ya no lo usa nadie.
  if (datos.archivoUrl && documento.archivoUrl && documento.archivoUrl !== datos.archivoUrl) {
    await borrarArchivoSiHuerfano(documento.archivoUrl);
  }

  const vehiculo = await db.vehiculo.findUnique({ where: { id: vehiculoId }, include: INCLUDE });
  return serializar(vehiculo);
}

// Se editan placa, tipo de unidad, cuadrilla y qué documentos aplican.
// La empresa no, por la misma razón que en Equipos (es una decisión de
// negocio, no una corrección de datos).
//
// Cambiar el tipo NUNCA borra documentos: los que no corresponden al
// nuevo se conservan con su archivo (ver correspondeAlTipo) aunque no
// vengan en la lista, y los que vuelven a corresponder tampoco se quitan
// en ese mismo guardado (solo en una edición posterior, a propósito).
export async function actualizarVehiculo(vehiculoId, { placa, tipoUnidad, tipoUnidadAnterior, cuadrilla, documentos }, empresasPermitidas, usuario) {
  await buscarVehiculo(vehiculoId, empresasPermitidas);

  const placaLimpia = placa.trim().toUpperCase();
  const otroConEsaPlaca = await db.vehiculo.findUnique({ where: { placa: placaLimpia } });
  if (otroConEsaPlaca && otroConEsaPlaca.id !== vehiculoId) {
    throw new ApiError(409, "PLACA_DUPLICADA", "Esa placa ya la usa otro vehículo.");
  }

  const archivosLiberados = [];
  const cambios = [];
  const { actualizado, tipoPrevio, tipoNuevo } = await db.$transaction(async (tx) => {
    // Con la fila bloqueada: dos ediciones a la vez no se mezclan (el tipo
    // decide qué documentos se pueden quitar).
    await tx.$queryRaw`SELECT id FROM vehiculos WHERE id = ${vehiculoId} FOR UPDATE`;
    const vehiculo = await tx.vehiculo.findUnique({ where: { id: vehiculoId }, include: INCLUDE });
    if (!vehiculo) throw new ApiError(404, "NO_ENCONTRADO", "El vehículo no existe.");
    const tipoPrevio = vehiculo.tipoUnidad;
    if (tipoUnidadAnterior && TIPO_A_ENUM[tipoUnidadAnterior] !== tipoPrevio) {
      throw conflicto(`Otra persona cambió el tipo de este vehículo a ${ENUM_A_TIPO[tipoPrevio]} mientras lo editabas. Recarga la página y vuelve a editarlo.`, "TIPO_UNIDAD_CAMBIADO");
    }
    const tipoNuevo = tipoUnidad ? TIPO_A_ENUM[tipoUnidad] : tipoPrevio;

    if (documentos) {
      validarDocumentosParaUnidad(tipoNuevo, documentos);
      // `documentos` es la lista completa de los que aplican: los del
      // catálogo que ya no vienen se desmarcaron. Los del sistema
      // anterior y los de otro tipo no se tocan desde acá.
      const actuales = vehiculo.documentos.filter((d) => d.tipoDocumento);
      const porClave = new Map(actuales.map((d) => [d.tipoDocumento, d]));
      const claves = new Set(documentos.map((d) => d.tipo));
      const sePuedeQuitar = (d) => correspondeAlTipo(d.tipoDocumento, tipoPrevio) && correspondeAlTipo(d.tipoDocumento, tipoNuevo);
      for (const quitado of actuales.filter((d) => !claves.has(d.tipoDocumento) && sePuedeQuitar(d))) {
        await tx.documentoVehiculo.delete({ where: { id: quitado.id } });
        if (quitado.archivoUrl) archivosLiberados.push(quitado.archivoUrl);
        cambios.push(`−${nombreDocumento(quitado)}`);
      }
      for (const d of documentos) {
        const existente = porClave.get(d.tipo);
        if (existente) {
          await tx.documentoVehiculo.update({ where: { id: existente.id }, data: datosDocumento(d, existente) });
          if (d.archivoUrl && existente.archivoUrl && existente.archivoUrl !== d.archivoUrl) archivosLiberados.push(existente.archivoUrl);
        } else {
          await tx.documentoVehiculo.create({
            data: { vehiculoId, tipoDocumento: d.tipo, tipo: infoDocumento(d.tipo).nombre, ...datosDocumento(d) },
          });
          cambios.push(`+${infoDocumento(d.tipo).nombre}`);
        }
      }
    }
    const v = await tx.vehiculo.update({
      where: { id: vehiculoId },
      data: { placa: placaLimpia, tipoUnidad: tipoNuevo, cuadrilla: cuadrilla || null },
      include: INCLUDE,
    });
    // El cambio de tipo va en su propia línea de la hoja de vida.
    if (tipoNuevo !== tipoPrevio) {
      await tx.historialVehiculo.create({
        data: { vehiculoId, usuarioId: usuario.id, titulo: `Tipo de unidad cambiado: ${ENUM_A_TIPO[tipoPrevio]} → ${ENUM_A_TIPO[tipoNuevo]}` },
      });
    }
    const otrosDatos = placaLimpia !== vehiculo.placa || (cuadrilla || null) !== vehiculo.cuadrilla;
    if (tipoNuevo === tipoPrevio || cambios.length || otrosDatos) {
      await tx.historialVehiculo.create({
        data: { vehiculoId, usuarioId: usuario.id, titulo: cambios.length ? `Datos actualizados (documentos: ${cambios.join(", ")})` : "Datos actualizados" },
      });
    }
    return { actualizado: v, tipoPrevio, tipoNuevo };
  });

  if (tipoNuevo !== tipoPrevio) {
    registrarEventoAuditoria({
      evento: "vehiculo_tipo_cambiado",
      usuarioId: usuario.id,
      usuario: usuario.usuario,
      vehiculo: { id: vehiculoId, placa: actualizado.placa },
      anterior: ENUM_A_TIPO[tipoPrevio],
      nuevo: ENUM_A_TIPO[tipoNuevo],
    });
  }

  // Fuera de la transacción: el archivo se borra solo si ya quedó libre.
  for (const url of archivosLiberados) await borrarArchivoSiHuerfano(url);
  return serializar(actualizado);
}

// Solo se puede borrar un vehículo que nunca tuvo actividad real (ni
// documentos adjuntos, ni equipos asignados) — para cualquier otro
// caso no hay un equivalente a "dar de baja" todavía, así que por
// ahora simplemente no se deja borrar (evita perder historial real).
export async function eliminarVehiculo(vehiculoId, empresasPermitidas) {
  const vehiculo = await buscarVehiculo(vehiculoId, empresasPermitidas);

  const equiposAsignados = await db.equipo.count({ where: { vehiculoId } });
  if (equiposAsignados > 0) {
    throw conflicto(`No se puede eliminar el vehículo ${vehiculo.placa}: tiene ${equiposAsignados} ${equiposAsignados === 1 ? "equipo asignado" : "equipos asignados"}. Reasígnalos o devuélvelos al almacén primero.`, "VEHICULO_CON_EQUIPOS");
  }
  const documentosConArchivo = vehiculo.documentos.filter((d) => d.archivoNombre).length;
  if (documentosConArchivo > 0) {
    throw conflicto(`No se puede eliminar el vehículo ${vehiculo.placa}: ya tiene ${documentosConArchivo} ${documentosConArchivo === 1 ? "documento adjunto" : "documentos adjuntos"} (SOAT, revisión técnica...) que se perderían.`, "VEHICULO_CON_DOCUMENTOS");
  }

  await db.vehiculo.delete({ where: { id: vehiculoId } });
  return { ok: true };
}

export async function obtenerHistorial(placa, empresasPermitidas) {
  const vehiculo = await db.vehiculo.findUnique({
    where: { placa },
    include: { historial: { orderBy: { creadoEn: "desc" }, include: { usuario: true } }, empresaDuena: true, empresaUso: true },
  });
  if (!vehiculo) return [];
  if (!tieneAccesoAlVehiculo(vehiculo, empresasPermitidas)) throw sinPermiso();

  return vehiculo.historial.map((h) => ({
    titulo: h.titulo,
    fecha: formatearFecha(h.creadoEn),
    actor: h.usuario?.nombre || "Sistema",
    ...(h.tono ? { tone: h.tono } : {}),
  }));
}
