import "./Carga.css";

// Esqueletos de carga de los listados principales: la forma de lo que va a
// llegar (tarjetas, filas o indicadores) en vez de un spinner. Así la
// página no cambia de forma al cargar y se lee antes dónde va cada cosa.
// Laten suave (opacidad, 1.6 s; @keyframes esqueleto-latido en Carga.css);
// con movimiento reducido quedan quietos. El lector de pantalla oye el
// mismo texto de antes ("Cargando equipos…"), una sola vez.

const LATIDO = "animate-[esqueleto-latido_1.6s_ease-in-out_infinite] motion-reduce:animate-none";
// Línea de texto falsa. El gris es decorativo (aria-hidden), no lleva texto.
// (Cada forma lleva un solo alto y un solo radio: no se suman dos clases de
// la misma propiedad en un elemento.)
const GRIS = `block [background:#e3e8ef] ${LATIDO}`;
const LINEA = `${GRIS} h-3 rounded-sm`;
const LINEA_CHICA = `${GRIS} h-2.5 rounded-sm`;
const TARJETA = "flex flex-col gap-3 rounded-lg border border-border [background:var(--card)] [box-shadow:var(--shadow-sm)] p-4";
const FILAS = "flex flex-col rounded-lg border border-border [background:var(--card)] [box-shadow:var(--shadow-sm)]";
const FILA = "flex items-center gap-3 border-b border-b-border px-4 py-3.5 last:border-b-0";
const INDICADOR = "flex flex-col gap-3 rounded-lg border border-border [background:var(--card)] [box-shadow:var(--shadow-sm)] p-[18px] max-md:p-3";

// Anchos variados para que no parezca una grilla de barras iguales.
const ANCHOS = ["62%", "48%", "71%", "55%", "66%", "44%"];

function Tarjeta({ i }) {
  return (
    <div className={TARJETA}>
      <span className={LINEA} style={{ width: ANCHOS[i % ANCHOS.length] }} />
      <span className={LINEA_CHICA} style={{ width: "38%" }} />
      <span className="mt-2 flex flex-col gap-2">
        <span className={LINEA_CHICA} style={{ width: "84%" }} />
        <span className={LINEA_CHICA} style={{ width: "70%" }} />
        <span className={LINEA_CHICA} style={{ width: "58%" }} />
      </span>
      <span className="mt-2 flex gap-2">
        <span className={`${GRIS} h-8 w-[72px] rounded`} />
        <span className={`${GRIS} h-8 w-[88px] rounded`} />
      </span>
    </div>
  );
}

function Fila({ i }) {
  return (
    <div className={FILA}>
      <span className={`${GRIS} size-[30px] shrink-0 rounded-[50%]`} />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className={LINEA} style={{ width: ANCHOS[i % ANCHOS.length] }} />
        <span className={LINEA_CHICA} style={{ width: "34%" }} />
      </span>
    </div>
  );
}

function Indicador() {
  return (
    <div className={INDICADOR}>
      <span className={`${GRIS} size-[34px] rounded`} />
      <span className={`${GRIS} h-6 rounded-sm`} style={{ width: "46%" }} />
      <span className={LINEA_CHICA} style={{ width: "70%" }} />
    </div>
  );
}

/**
 * @param {"tarjetas"|"filas"|"indicadores"} forma
 *   - tarjetas: tarjetas dentro de `grilla` (las mismas clases de la grilla
 *     real, para que ocupen lo mismo).
 *   - filas: filas con avatar y dos líneas dentro de un panel (tablas,
 *     fichas por persona, vencimientos).
 *   - indicadores: cajas de indicador, sin contenedor propio (van dentro de
 *     la grilla de indicadores del Dashboard).
 * @param {number} cantidad
 * @param {string} texto  lo que oye el lector de pantalla
 * @param {string} [grilla]  clases de la grilla (forma "tarjetas")
 * @param {boolean} [enPanel]  filas dentro de un panel que ya tiene borde
 */
export default function Esqueleto({ forma = "tarjetas", cantidad = 6, texto = "Cargando información…", grilla = "", enPanel = false }) {
  const n = Array.from({ length: cantidad }, (_, i) => i);
  const anuncio = <span className="sr-only">{texto}</span>;

  if (forma === "indicadores") {
    return (
      <div className="contents" role="status" aria-live="polite" aria-busy="true">
        {anuncio}
        {n.map((i) => (
          <div key={i} aria-hidden="true" className="contents">
            <Indicador />
          </div>
        ))}
      </div>
    );
  }

  if (forma === "filas") {
    return (
      <div role="status" aria-live="polite" aria-busy="true">
        {anuncio}
        <div className={enPanel ? "flex flex-col" : FILAS} aria-hidden="true">
          {n.map((i) => (
            <Fila key={i} i={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" aria-busy="true">
      {anuncio}
      <div className={grilla} aria-hidden="true">
        {n.map((i) => (
          <Tarjeta key={i} i={i} />
        ))}
      </div>
    </div>
  );
}
