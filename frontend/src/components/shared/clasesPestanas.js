/**
 * Pestañas de pantalla (Finanzas, RRHH y Operaciones). Gancho que se queda:
 * tabs (responsive.css: en celular ocupan todo el ancho y se desplazan).
 */

export const PESTANAS = "tabs mb-5 flex w-fit gap-1 rounded border border-border [background:var(--card)] p-[3px]";

// Cambio de pestaña: solo color (fondo y texto), en --duracion-1.
export const PESTANA = `rounded-sm [border:none] px-[18px] py-2 text-[13.5px] font-medium
  [transition:background-color_var(--duracion-1)_var(--curva-estandar),color_var(--duracion-1)_var(--curva-estandar)]`;
export const PESTANA_NORMAL = "[background:none] text-muted hover:[background:var(--gray-tint)] hover:text-text";
export const PESTANA_ACTIVA = "[background:var(--accion-tint)] text-accion-dark";
