// ============================================================
// Vigencia de inspección por tipo de equipo: la fecha de vencimiento
// sale de la fecha de inspección + N meses de calendario (N = vigencia
// del tipo, 1 a 60, configurable solo por un SuperAdmin desde
// Administración > "Vigencias de inspección").
//
// Todo trabaja con días "AAAA-MM-DD" sin hora (el día de Perú tal como
// lo escribió el usuario): ninguna zona horaria puede correr el día.
//
// El frontend tiene una copia idéntica de sumarMeses en
// frontend/src/utils/vigenciaInspeccion.js (solo para mostrar el valor
// antes de guardar); las pruebas de vigenciaInspeccion.test.js comprueban
// las dos. Quien decide lo que se guarda es siempre este archivo.
// ============================================================

export const VIGENCIA_MIN = 1;
export const VIGENCIA_MAX = 60;

const RE_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "AAAA-MM-DD" que existe en el calendario (rechaza 2026-02-30). */
export function esDiaValido(dia) {
  const m = typeof dia === "string" && RE_DIA.exec(dia);
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mes < 1 || mes > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(a, mes, 0)).getUTCDate();
}

/** Vigencia válida: entero de 1 a 60 meses. */
export function esVigenciaValida(meses) {
  return Number.isInteger(meses) && meses >= VIGENCIA_MIN && meses <= VIGENCIA_MAX;
}

/**
 * Suma `meses` meses de calendario a un día "AAAA-MM-DD". Si ese día no
 * existe en el mes de destino, usa el último día de ese mes
 * (31 ene + 1 → 28 feb, o 29 en año bisiesto).
 */
export function sumarMeses(dia, meses) {
  if (!esDiaValido(dia)) throw new RangeError(`Fecha inválida: ${dia}`);
  if (!Number.isInteger(meses) || meses < 0) throw new RangeError(`Meses inválidos: ${meses}`);
  const [a, m, d] = dia.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  return `${pad(anio, 4)}-${pad(mes)}-${pad(Math.min(d, ultimo))}`;
}

/**
 * Decide la fecha de vencimiento que se guarda y si es manual.
 *
 *   - Tipo CON vigencia: si no llega fecha de vencimiento, se calcula
 *     (manual = false). Si llega y coincide con el cálculo, también es
 *     calculada. Si llega distinta, es una corrección a mano
 *     (manual = true) y tiene que ser POSTERIOR a la inspección.
 *   - Tipo SIN vigencia: como siempre, la fecha es obligatoria y no puede
 *     ser anterior a la inspección (el mismo día se acepta). Se marca
 *     manual: la escribió el usuario.
 *
 * Devuelve { fechaVencimiento, manual, calculada } (calculada: el valor
 * que daría la vigencia, o null) o { error } con el mensaje para un 400.
 */
export function resolverVencimiento({ fechaInspeccion, fechaVencimiento, vigenciaMeses }) {
  if (!esDiaValido(fechaInspeccion)) return { error: "Fecha de inspección: fecha inválida." };
  const venc = fechaVencimiento == null || fechaVencimiento === "" ? null : fechaVencimiento;
  if (venc !== null && !esDiaValido(venc)) return { error: "Fecha de vencimiento: fecha inválida." };

  if (vigenciaMeses != null) {
    const calculada = sumarMeses(fechaInspeccion, vigenciaMeses);
    if (venc === null || venc === calculada) return { fechaVencimiento: calculada, manual: false, calculada };
    if (venc <= fechaInspeccion) return { error: "La fecha de vencimiento corregida a mano tiene que ser posterior a la fecha de inspección." };
    return { fechaVencimiento: venc, manual: true, calculada };
  }

  if (venc === null) return { error: "Completa el campo obligatorio: Fecha de vencimiento." };
  if (venc < fechaInspeccion) return { error: "La fecha de vencimiento no puede ser anterior a la fecha de inspección." };
  return { fechaVencimiento: venc, manual: true, calculada: null };
}
