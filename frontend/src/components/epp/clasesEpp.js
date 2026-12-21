// Clases de Entrega de EPP. La ficha (persona o tipo de EPP con sus
// registros) es la compartida de RRHH / Operaciones (shared/clasesFicha.js);
// acá va solo lo propio del módulo.
import { ESTADO_BASE, ESTADO_PUNTO } from "../shared/clasesTarjeta";
import { AVATAR } from "../rrhh/clasesRrhh";

export { ESTADO_PUNTO, AVATAR };

// Estado de una entrega (mismos colores que RRHH: verde, ámbar, rojo; gris
// sin renovación y azul la reemplazada por una más nueva).
export const ESTADO_EPP = {
  vigente: `${ESTADO_BASE} bg-success-tint text-success-dark`,
  porvencer: `${ESTADO_BASE} bg-volt-tint text-volt-dark`,
  vencido: `${ESTADO_BASE} bg-danger-tint text-danger-dark`,
  sinrenovacion: `${ESTADO_BASE} bg-gray-tint text-gray-dark`,
  reemplazada: `${ESTADO_BASE} bg-electro-tint text-electro-dark`,
};

// Línea sobre el listado: cuántas entregas hay y «Descargar kardex».
export const BARRA_LISTA = "-mt-1 mb-3.5 flex flex-wrap items-center justify-between gap-2";
export const CONTEO = "m-0 text-sm text-muted";
export const BOTON_ICONO = "inline-flex items-center gap-1.5";

export const EMPRESAS = "flex flex-wrap gap-1.5";
export const DNI = "[font-family:var(--font-mono)] text-xs text-muted";
export const ACCIONES_FICHA = "flex flex-wrap gap-2";
export const ACCION_FICHA = "inline-flex min-h-11 items-center gap-1.5 text-[13.5px]";
export const TITULO_REGISTRO = "inline-flex min-w-0 flex-col items-start gap-0.5";
export const TITULO_REGISTRO_TEXTO = "font-semibold text-text wrap-anywhere";
export const COMENTARIO = "m-0 text-sm text-muted wrap-anywhere";
export const PIE_REGISTRO = "flex flex-wrap items-center justify-between gap-2";
export const AUDITORIA = "text-xs text-muted-2";
export const INACTIVO = `${ESTADO_BASE} bg-gray-tint text-gray-dark`;

// Formulario de entrega: «Registrar trabajador nuevo» / «Elegir de la lista».
export const ENLACE_MODO = "link-button mt-1.5 text-sm";
// Casillas (No se renueva, tipos del kardex).
export const CASILLA = "[&&]:flex min-h-11 cursor-pointer items-center gap-2 text-[13.5px] text-text";
export const CASILLA_INPUT = "h-auto w-auto";
export const LISTA_CASILLAS = "m-0 grid max-h-[264px] list-none grid-cols-1 gap-x-3 overflow-y-auto overscroll-contain rounded border border-border p-2 px-3 md:grid-cols-2";
