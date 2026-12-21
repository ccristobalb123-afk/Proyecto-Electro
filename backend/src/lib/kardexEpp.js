// ============================================================
// Kardex de EPP con el formato oficial PP-SST-F-045 (plantillas/).
//
// Qué va en cada celda de la plantilla (una hoja = un tipo de EPP):
//   A4:D4 razón social · E4:F4 RUC · G4:I4 domicilio · J4:M4 actividad
//   A6:E8 nombre del EPP
//   filas 10 a 45 (36 por hoja): A ítem, B:C apellidos y nombres, D:F DNI,
//     G cantidad, H motivo (D/H/R), I fecha de entrega, J fecha de
//     renovación, K:L firma (vacía: se firma en papel), M comentario
//   A47 «NOMBRE: …», A48 «CARGO: …», I47 «FECHA: …» (responsable: quien
//     descarga); I48 «FIRMA:» queda para firmar.
// Más de 36 entregas de un tipo: hojas adicionales con la misma cabecera
// («Casco (2)»…) y el ítem sigue contando (37, 38…).
//
// Plantilla de cada empresa:
//   1. plantillas/epp/<slug>.xlsx si existe (la de esa empresa, con su
//      logo y su código de formato): se respeta; solo se reemplazan los
//      datos de la fila 4 que la empresa tenga cargados.
//   2. Si no, plantillas/PP-SST-F-045.xlsx (de Procesos Productivos):
//      - para la empresa cuyo RUC es el de la plantilla, tal cual;
//      - para cualquier otra, sin logo, sin el código de M1, con sus datos
//        en la fila 4 (vacíos si no los tiene) y su razón social en lugar
//        de «PROCESOS PRODUCTIVOS S.A.C.» en el texto legal del pie.
// ============================================================
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirPlantilla, generarLibro } from "./plantillaXlsx.js";

const DIR_PLANTILLAS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "plantillas");
export const RUTA_PLANTILLA_BASE = path.join(DIR_PLANTILLAS, "PP-SST-F-045.xlsx");
export const DIR_PLANTILLAS_EMPRESA = path.join(DIR_PLANTILLAS, "epp");

/** RUC y razón social que trae escritos la plantilla base (Procesos Productivos). */
export const RUC_PLANTILLA_BASE = "20504874401";
export const RAZON_SOCIAL_EN_TEXTO_LEGAL = "PROCESOS PRODUCTIVOS S.A.C.";

export const FILA_INICIAL = 10;
export const FILAS_POR_HOJA = 36;

/** Columna MOTIVO del formato. */
export const MOTIVOS = {
  DOTACION: { letra: "D", texto: "Dotación normal" },
  RENOVACION: { letra: "H", texto: "Renovación por deterioro" },
  REPOSICION: { letra: "R", texto: "Reposición por hurto/pérdida" },
};

/** "2026-12-05" → "05/12/2026". */
export function fechaFormato(dia) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** Celdas de la fila 4 y del pie legal según la empresa y la plantilla. */
function celdasDeEmpresa(empresa, { propia, textoLegal }) {
  const ruc = empresa.ruc && /^\d{11}$/.test(empresa.ruc) ? Number(empresa.ruc) : null;
  if (propia) {
    // Plantilla de la propia empresa: lo que tenga cargado reemplaza a lo
    // escrito en la plantilla; lo que no, se deja como está.
    const celdas = {};
    if (empresa.razonSocial) celdas.A4 = empresa.razonSocial;
    if (ruc) celdas.E4 = ruc;
    if (empresa.domicilio) celdas.G4 = empresa.domicilio;
    if (empresa.actividadEconomica) celdas.J4 = empresa.actividadEconomica;
    return { celdas, sinImagenes: false };
  }
  const razon = empresa.razonSocial || empresa.nombre;
  return {
    celdas: {
      A4: razon,
      E4: ruc,
      G4: empresa.domicilio || null,
      J4: empresa.actividadEconomica || null,
      M1: null, // el código PP-SST-F-045 es de Procesos Productivos
      A49: textoLegal ? textoLegal.split(RAZON_SOCIAL_EN_TEXTO_LEGAL).join(razon.toUpperCase()) : undefined,
    },
    sinImagenes: true,
  };
}

/**
 * Arma las hojas del libro (función pura: la prueban los tests).
 * @param {object} p
 * @param {object} p.empresa     { nombre, razonSocial, ruc, domicilio, actividadEconomica }
 * @param {Array<{titulo: string, entregas: Array<{trabajador, dni, cantidad, motivo, fechaEntrega, fechaRenovacion, comentario}>}>} p.grupos
 *   Un grupo por tipo de EPP (titulo = nombre del EPP), con sus entregas ya ordenadas.
 * @param {{nombre: string, cargo?: string|null}} p.responsable
 * @param {string} p.fecha       "AAAA-MM-DD" del día de la descarga
 * @param {boolean} p.propia     la plantilla es de esta empresa
 * @param {string} [p.textoLegal] texto de A49 en la plantilla
 */
export function armarHojas({ empresa, grupos, responsable, fecha, propia, textoLegal }) {
  const deEmpresa = celdasDeEmpresa(empresa, { propia, textoLegal });
  const pie = {
    A47: `NOMBRE: ${responsable.nombre}`,
    A48: `CARGO: ${responsable.cargo || ""}`.trimEnd(),
    I47: `FECHA: ${fechaFormato(fecha)}`,
  };
  const hojas = [];
  for (const grupo of grupos) {
    const paginas = Math.max(1, Math.ceil(grupo.entregas.length / FILAS_POR_HOJA));
    for (let p = 0; p < paginas; p++) {
      const celdas = { ...deEmpresa.celdas, A6: grupo.titulo, ...pie };
      for (let k = 0; k < FILAS_POR_HOJA; k++) {
        const fila = FILA_INICIAL + k;
        const item = p * FILAS_POR_HOJA + k + 1;
        celdas[`A${fila}`] = item;
        const e = grupo.entregas[item - 1];
        if (!e) continue;
        celdas[`B${fila}`] = e.trabajador;
        celdas[`D${fila}`] = e.dni; // texto: un DNI puede empezar con 0
        celdas[`G${fila}`] = e.cantidad;
        celdas[`H${fila}`] = MOTIVOS[e.motivo]?.letra ?? "";
        celdas[`I${fila}`] = fechaFormato(e.fechaEntrega);
        celdas[`J${fila}`] = e.fechaRenovacion ? fechaFormato(e.fechaRenovacion) : "—";
        celdas[`M${fila}`] = e.comentario || null;
      }
      for (const [ref, v] of Object.entries(celdas)) if (v === undefined) delete celdas[ref];
      hojas.push({ nombre: grupo.titulo, celdas, sinImagenes: deEmpresa.sinImagenes });
    }
  }
  return hojas;
}

// Plantillas abiertas, por ruta y fecha de modificación (si alguien la
// reemplaza en el servidor, se vuelve a leer sin reiniciar).
const cache = new Map();

async function cargar(ruta) {
  const { mtimeMs } = await fs.stat(ruta);
  const guardada = cache.get(ruta);
  if (guardada?.mtimeMs === mtimeMs) return guardada.plantilla;
  const plantilla = await abrirPlantilla(await fs.readFile(ruta));
  cache.set(ruta, { mtimeMs, plantilla });
  return plantilla;
}

/** La plantilla que corresponde a la empresa, y si es la suya. */
export async function plantillaDeEmpresa(empresa) {
  const propiaRuta = path.join(DIR_PLANTILLAS_EMPRESA, `${empresa.slug}.xlsx`);
  // El slug solo tiene minúsculas, números y guiones (lib/empresas.js):
  // no puede salir de la carpeta. Se comprueba igual.
  if (path.dirname(propiaRuta) === DIR_PLANTILLAS_EMPRESA) {
    try {
      return { plantilla: await cargar(propiaRuta), propia: true };
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }
  }
  return { plantilla: await cargar(RUTA_PLANTILLA_BASE), propia: empresa.ruc === RUC_PLANTILLA_BASE };
}

/** Genera el .xlsx (Buffer). Mismos parámetros que armarHojas, sin propia ni textoLegal. */
export async function generarKardex({ empresa, grupos, responsable, fecha }) {
  const { plantilla, propia } = await plantillaDeEmpresa(empresa);
  const hojas = armarHojas({ empresa, grupos, responsable, fecha, propia, textoLegal: String(plantilla.valor("A49") || "") });
  return generarLibro(plantilla, hojas);
}
