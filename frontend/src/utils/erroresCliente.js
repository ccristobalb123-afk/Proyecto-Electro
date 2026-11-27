import { BASE_URL } from "../services/apiClient";

/**
 * Errores de pantalla (los que atrapan los error boundaries de React):
 * reconocer un chunk que falta y avisar al servidor (POST
 * /api/errores-cliente → línea ERROR_CLIENTE en el log de PM2).
 *
 * Se manda desde un solo sitio: las opciones onCaughtError y
 * onUncaughtError de createRoot (main.jsx), que React 19 llama con cada
 * error atrapado por un boundary o no atrapado, junto con la pila de
 * componentes. Así los boundaries solo muestran el mensaje.
 */

// Un archivo JS/CSS de la app que ya no existe en el servidor: casi siempre
// una publicación nueva con la pestaña abierta (vite build borra los
// archivos de la versión anterior). Textos de Chrome/Edge, Firefox, Safari
// y del precargador de CSS de Vite.
const CHUNK_QUE_FALTA = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

export function esErrorDeChunk(error) {
  return CHUNK_QUE_FALTA.test(String(error?.message ?? error ?? ""));
}

// Versión del build: el nombre del archivo principal (index-AbC123.js), que
// cambia con cada publicación. "dev" en desarrollo.
const VERSION = /\/assets\/([\w-]+)\.js/.exec(import.meta.url)?.[1] ?? "dev";

// Para no mandar el mismo error en bucle: cada error una sola vez por carga
// de página, y como mucho 5 en total. El servidor además limita a 10 cada
// 15 minutos.
const MAXIMO_POR_CARGA = 5;
const enviados = new Set();

const recortar = (texto, max) => String(texto ?? "").slice(0, max);

function pilaDe(error, info) {
  // La pila de componentes (nombres y archivos) dice dónde se rompió la
  // pantalla; si no hay, la del error. Sin el dominio, para que quepa más.
  const pila = info?.componentStack || error?.stack || "";
  return recortar(pila.split(window.location.origin).join("").trim(), 1200);
}

/** Avisa al servidor de un error de pantalla. Si falla, no reintenta ni muestra nada. */
export function reportarErrorCliente(error, info) {
  try {
    const mensaje = recortar(error instanceof Error ? `${error.name}: ${error.message}` : error, 300) || "Error sin mensaje";
    const ruta = window.location.pathname; // sin ?query ni #hash
    const clave = `${mensaje}|${ruta}`;
    if (enviados.has(clave) || enviados.size >= MAXIMO_POR_CARGA) return;
    enviados.add(clave);
    const pila = pilaDe(error, info);
    fetch(new URL(BASE_URL + "/errores-cliente", window.location.origin), {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensaje, ruta: recortar(ruta, 200), version: VERSION, ...(pila ? { pila } : {}) }),
    }).catch(() => {});
  } catch {
    // Reportar nunca debe romper nada más.
  }
}
