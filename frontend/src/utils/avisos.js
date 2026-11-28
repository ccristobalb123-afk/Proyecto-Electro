// Texto de detalle de un aviso de vencimiento para las listas (Dashboard y
// panel de la campana), sin repetir lo que ya dice la etiqueta de urgencia.
//
// El backend arma un solo cuerpo para el push, la campana y el Dashboard
// (backend/src/lib/mensajesAlerta.js, construirMensaje):
//   "<sujeto>[ (<empresa>)] <cuándo> (<dd/mm/aaaa>)."
//   <cuándo> = "vence(n) en N días" | "vence(n) hoy" | "venció/vencieron hace N días"
// En la lista, al lado va la etiqueta ("Vencido, hace 5 días", "Vence hoy",
// "En 3 días"), así que acá el plazo se cambia por la fecha:
//   "La licencia de Juan Pérez · venció el 12/11/2026"
// Si el cuerpo no tiene esa forma (un mensaje nuevo del backend), va tal cual.

const PLAZO = /\s+(vencen?|venció|vencieron)\s+(?:en\s+\d+\s+días?|hoy|hace\s+\d+\s+días?)\s+\((\d{2}\/\d{2}\/\d{4})\)\.?$/;

export function detalleAviso(aviso) {
  const cuerpo = aviso?.cuerpo ?? "";
  const m = cuerpo.match(PLAZO);
  if (!m) return cuerpo;
  return `${cuerpo.slice(0, m.index)} · ${m[1]} el ${m[2]}`;
}
