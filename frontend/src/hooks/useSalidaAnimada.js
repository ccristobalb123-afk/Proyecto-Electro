import { useEffect, useState } from "react";

// Duración de la salida: la misma de --duracion-salida (tokens.css), leída
// una vez, para que el CSS siga siendo la única fuente. 120 ms si no se
// puede leer.
let duracionSalidaMs = null;
export function duracionSalida() {
  if (duracionSalidaMs === null) {
    const valor = getComputedStyle(document.documentElement).getPropertyValue("--duracion-salida").trim();
    const ms = valor.endsWith("ms") ? parseFloat(valor) : parseFloat(valor) * 1000;
    duracionSalidaMs = Number.isFinite(ms) && ms > 0 ? ms : 120;
  }
  return duracionSalidaMs;
}

/**
 * Retrasa el desmontaje de algo que se cierra (modal, menú, panel) lo justo
 * para que se vea su animación de salida (--duracion-salida, 120 ms).
 *
 *   const { montado, saliendo } = useSalidaAnimada(abierto);
 *   if (!montado) return null;
 *   // saliendo: poner la clase de salida, sacarlo del foco y de los
 *   // clics (inert) y quitar aria-modal / role si corresponde.
 *
 * Nada espera a la animación: quien lo cierra ya cerró (el estado del padre
 * cambió, el foco ya volvió, la acción ya corrió); esto solo deja el
 * dibujo unos milisegundos más, sin recibir clics ni teclado. Si se vuelve
 * a abrir mientras sale, se queda abierto sin parpadear.
 */
export function useSalidaAnimada(abierto) {
  const [montado, setMontado] = useState(abierto);
  const [saliendo, setSaliendo] = useState(false);

  // Ajuste durante el render (patrón de React para estado derivado de
  // props): así el primer cuadro después de cerrar ya lleva la clase de
  // salida, sin un cuadro intermedio.
  if (abierto && (!montado || saliendo)) {
    setMontado(true);
    setSaliendo(false);
  } else if (!abierto && montado && !saliendo) {
    setSaliendo(true);
  }

  useEffect(() => {
    if (!saliendo) return undefined;
    const t = setTimeout(() => {
      setMontado(false);
      setSaliendo(false);
    }, duracionSalida());
    return () => clearTimeout(t);
  }, [saliendo]);

  return { montado, saliendo };
}
