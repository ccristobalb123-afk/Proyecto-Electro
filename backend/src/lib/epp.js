// ============================================================
// Entrega de EPP: reglas puras (sin base de datos), probadas en
// epp.test.js. El servicio (services/epp.service.js) las usa al guardar,
// al listar y al armar los avisos.
// ============================================================
import { esDiaValido, sumarMeses } from "./vigenciaInspeccion.js";
import { calcularEstado } from "./estadoVencimiento.js";

export const VIDA_UTIL_MIN = 1;
export const VIDA_UTIL_MAX = 120;
export const CANTIDAD_MAX = 999;
export const NOMBRE_TIPO_MIN = 2;
export const NOMBRE_TIPO_MAX = 60;
export const COMENTARIO_MAX = 200;

/**
 * Días antes de la fecha de renovación en que empieza a avisar: los mismos
 * 30 días que traen por defecto contratos, cursos y documentos. El push
 * sigue hasta 3 días después de vencer (DIAS_AVISO_DESPUES_DE_VENCER), y
 * la campana y el Dashboard muestran lo vencido hasta que se renueve.
 */
export const DIAS_AVISO_EPP = 30;

export const MOTIVOS_EPP = ["DOTACION", "RENOVACION", "REPOSICION"];

/** Estados de una entrega, para mostrar y filtrar. */
export const ESTADOS_EPP = ["vigente", "porvencer", "vencido", "sinrenovacion", "reemplazada"];

/**
 * Decide la fecha de renovación que se guarda.
 *   - `fechaRenovacion` undefined: se calcula con la vida útil del tipo
 *     (fecha de entrega + N meses); sin vida útil, queda sin renovación.
 *   - null: «no se renueva» (lo eligió el usuario).
 *   - "AAAA-MM-DD": si coincide con el cálculo, es calculada; si no, es una
 *     corrección a mano y tiene que ser posterior a la entrega.
 * Devuelve { fechaRenovacion, manual } o { error } (mensaje para un 400).
 */
export function resolverRenovacion({ fechaEntrega, fechaRenovacion, vidaUtilMeses }) {
  if (!esDiaValido(fechaEntrega)) return { error: "Fecha de entrega: fecha inválida." };
  const calculada = vidaUtilMeses != null ? sumarMeses(fechaEntrega, vidaUtilMeses) : null;
  if (fechaRenovacion === undefined) return { fechaRenovacion: calculada, manual: false };
  if (fechaRenovacion === null) return { fechaRenovacion: null, manual: calculada !== null };
  if (!esDiaValido(fechaRenovacion)) return { error: "Fecha de renovación: fecha inválida." };
  if (fechaRenovacion === calculada) return { fechaRenovacion, manual: false };
  if (fechaRenovacion <= fechaEntrega) return { error: "La fecha de renovación tiene que ser posterior a la fecha de entrega." };
  return { fechaRenovacion, manual: true };
}

/** Clave de «la misma dotación»: trabajador + tipo de EPP + empresa. */
export function claveDotacion(e) {
  return `${e.personalId}-${e.tipoEppId}-${e.empresaId}`;
}

/** "AAAA-MM-DD" de una columna DATE (partes UTC). */
export function diaIso(fecha) {
  return fecha ? new Date(fecha).toISOString().slice(0, 10) : null;
}

/**
 * Ids de la ÚLTIMA entrega de cada trabajador + tipo + empresa (la de
 * fecha de entrega más reciente; a igual fecha, la registrada después).
 * Solo esa avisa la renovación: las anteriores ya se reemplazaron.
 * @param {Array<{id, personalId, tipoEppId, empresaId, fechaEntrega}>} entregas  sin las eliminadas
 */
export function idsDeUltimas(entregas) {
  const ultima = new Map();
  for (const e of entregas) {
    const clave = claveDotacion(e);
    const actual = ultima.get(clave);
    const dia = diaIso(e.fechaEntrega);
    if (!actual || dia > actual.dia || (dia === actual.dia && e.id > actual.id)) ultima.set(clave, { id: e.id, dia });
  }
  return new Set([...ultima.values()].map((x) => x.id));
}

/** Estado de una entrega: reemplazada (hay otra más nueva), sin renovación, o según su fecha. */
export function estadoEntrega({ fechaRenovacion }, esUltima) {
  if (!esUltima) return "reemplazada";
  if (!fechaRenovacion) return "sinrenovacion";
  return calcularEstado(fechaRenovacion, DIAS_AVISO_EPP, null);
}
