// Copia de sumarMeses de backend/src/lib/vigenciaInspeccion.js, solo para
// mostrar la fecha de vencimiento calculada mientras se llena el
// formulario. Lo que se guarda lo calcula y valida el backend; las
// pruebas del backend (vigenciaInspeccion.test.js) comprueban que las dos
// copias den lo mismo.
//
// Días "AAAA-MM-DD" sin hora: ninguna zona horaria corre el día.

const RE_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "AAAA-MM-DD" que existe en el calendario (rechaza 2026-02-30). */
export function esDiaValido(dia) {
  const m = typeof dia === "string" && RE_DIA.exec(dia);
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mes < 1 || mes > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(a, mes, 0)).getUTCDate();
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

/** Vencimiento calculado, o "" si falta la fecha o el tipo no tiene vigencia. */
export function vencimientoCalculado(fechaInspeccion, vigenciaMeses) {
  return vigenciaMeses && esDiaValido(fechaInspeccion) ? sumarMeses(fechaInspeccion, vigenciaMeses) : "";
}

/** "6 meses" / "1 mes". */
export const textoMeses = (n) => `${n} ${n === 1 ? "mes" : "meses"}`;

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2026-09-15" → "15 sep 2026" (mismo formato que las tarjetas). */
export function textoDia(dia) {
  if (!esDiaValido(dia)) return dia || "";
  const [a, m, d] = dia.split("-").map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
}

// ---- Estado del campo en los formularios (ver CampoVencimiento.jsx) ----

/**
 * Valor que se guarda en el formulario además de la fecha:
 *   vencimientoManual  el usuario cambió la fecha calculada
 *   vencimientoBase    la fecha calculada cuando la cambió (si después
 *                      cambian el tipo o la inspección, se avisa que no
 *                      se recalculó)
 */
export function patchVencimiento(valor, calculada) {
  if (calculada && valor === calculada) return { fechaVencimiento: valor, vencimientoManual: false, vencimientoBase: "" };
  return { fechaVencimiento: valor, vencimientoManual: true, vencimientoBase: calculada };
}

/** Fecha que se ve (y se valida) en modo "auto": la calculada mientras no se corrija a mano. */
export function vencimientoEfectivo(valores, vigenciaMeses) {
  const calculada = vencimientoCalculado(valores.fechaInspeccion, vigenciaMeses);
  return vigenciaMeses && !valores.vencimientoManual ? calculada : valores.fechaVencimiento;
}
