import { IconLoader } from "../icons/Icons";
import "./Carga.css";

// Con movimiento reducido no gira: el texto en gerundio ya avisa que la
// operación está en curso, y el ícono queda quieto. El @keyframes está en
// Carga.css.
const GIRO = "shrink-0 animate-[spinner-girar_0.8s_linear_infinite] motion-reduce:animate-none";

/** Spinner único de la app (botones, diálogos, bloques de carga). */
export function Spinner({ tamano = 15, className = "" }) {
  return <IconLoader className={`${GIRO} ${className}`} width={tamano} height={tamano} aria-hidden="true" />;
}

// Botón con carga: lleva .btn-primary, .btn-danger o .btn-outline-sm (capa
// "components"); estas clases le ganan. Ocupado no es lo mismo que
// deshabilitado por el usuario: mantiene su color normal (sin el gris de
// :disabled, ver buttons.css) y el cursor de "trabajando".
const BOTON_CARGA = "relative inline-flex items-center justify-center gap-2 aria-busy:disabled:cursor-progress aria-busy:disabled:opacity-100";

// Giro integrado: el texto se desvanece (sigue ahí, ocupando su ancho: el
// botón no cambia de tamaño) y el giro aparece en el centro, creciendo
// desde el 60 %. Solo opacidad y escala, en --duracion-2; con movimiento
// reducido, solo el fundido (y el giro quieto, ver GIRO).
const CONTENIDO = `inline-flex items-center justify-center [gap:inherit]
  [transition:opacity_var(--duracion-1)_var(--curva-estandar)]`;
const CAPA_GIRO = `pointer-events-none absolute inset-0 flex items-center justify-center
  [transition:opacity_var(--duracion-2)_var(--curva-salida),scale_var(--duracion-2)_var(--curva-salida)]`;
const TEXTO_REDUCIDO = "hidden max-w-full truncate px-2 [font-variant-numeric:tabular-nums] motion-reduce:block";
const CAPA_GIRO_REPOSO = "opacity-0 scale-[0.6] motion-reduce:scale-100";
const CAPA_GIRO_CARGANDO = "opacity-100 scale-100";

/**
 * Botón que escribe en el backend. Mientras `cargando`:
 *   - se deshabilita (evita el doble envío y los registros duplicados),
 *   - el texto se desvanece y aparece el giro en su lugar, sin cambiar el
 *     ancho del botón (la barra de acciones no salta),
 *   - anuncia aria-busy y el texto en gerundio ("Guardando…") para
 *     lectores de pantalla.
 */
export function BotonCarga({
  cargando = false,
  textoCargando = "Guardando…",
  className = "btn-primary",
  type = "button",
  disabled,
  children,
  style,
  ...resto
}) {
  return (
    <button
      style={style}
      type={type}
      className={`${className} ${BOTON_CARGA}`}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      {...resto}
    >
      <span className={`${CONTENIDO} ${cargando ? "opacity-0" : ""}`} aria-hidden={cargando || undefined}>
        {children}
      </span>
      <span className={`${CAPA_GIRO} ${cargando ? CAPA_GIRO_CARGANDO : CAPA_GIRO_REPOSO}`} aria-hidden="true">
        <Spinner className="motion-reduce:hidden" />
        {/* Con movimiento reducido el giro no gira: en su lugar se lee el
            gerundio ("Guardando…"), que es lo que avisa. */}
        {cargando && <span className={TEXTO_REDUCIDO}>{textoCargando}</span>}
      </span>
      {cargando && <span className="sr-only">{textoCargando}</span>}
    </button>
  );
}
