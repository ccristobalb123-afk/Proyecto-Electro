// ============================================================
// Empresas: reglas que no dependen de la base (formato del slug y de
// los datos fiscales), para el validador y las pruebas.
//
// La LISTA de empresas vive en la tabla `empresas` (se da de alta y se
// edita en Administración › Empresas). Nada del sistema debe escribir
// "corevex" o "electro" a mano: los validadores comprueban el slug contra
// la base (validators/empresas.validators.js) y el frontend arma sus
// selectores con GET /api/empresas.
// ============================================================

/** Slug: minúsculas, números y guiones simples, de 2 a 30 caracteres. */
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MIN = 2;
export const SLUG_MAX = 30;
export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 60;
export const RAZON_SOCIAL_MAX = 150;
export const DOMICILIO_MAX = 200;
export const ACTIVIDAD_MAX = 150;

export function slugValido(slug) {
  return typeof slug === "string" && slug.length >= SLUG_MIN && slug.length <= SLUG_MAX && SLUG_REGEX.test(slug);
}

/** Texto opcional: espacios de más fuera; vacío → null (se guarda NULL, no ""). */
export function textoOpcional(valor) {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  const limpio = String(valor).trim().replace(/\s+/g, " ");
  return limpio === "" ? null : limpio;
}
