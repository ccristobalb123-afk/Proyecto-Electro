// Empresas: nombre visible, color de su etiqueta y listas para selectores.
//
// La lista sale de la base (GET /api/empresas): la carga AuthContext al
// abrir la sesión, antes de mostrar ninguna pantalla, y Administración ›
// Empresas la recarga al dar de alta o editar una. Viene en orden de alta
// (id) y marca con `permitida` las empresas a las que el usuario tiene
// acceso. Nada del frontend escribe "corevex" o "electro" a mano.
//
// Colores de las etiquetas: una paleta (--empresa-N-* en tokens.css) que
// se reparte en el orden de alta de la lista COMPLETA, así cada empresa
// conserva su color sea quien sea el usuario: CorevexSAC (1.ª) azul claro,
// ElectroSAC (2.ª) violeta suave, la 3.ª cian, etc.
//
// Las funciones son síncronas (las usan muchos componentes al pintar);
// los componentes que deben repintarse cuando cambia la lista usan el
// hook useEmpresas (hooks/useEmpresas.js).

let empresas = [];
const oyentes = new Set();

/** Reemplaza la lista (respuesta de GET /api/empresas) y avisa a los suscriptores. */
export function establecerEmpresas(lista) {
  empresas = Array.isArray(lista) ? lista : [];
  for (const oyente of oyentes) oyente();
}

/** Para useSyncExternalStore: devuelve la función que anula la suscripción. */
export function suscribirEmpresas(oyente) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

/** Todas las empresas, en orden de alta (misma referencia mientras no cambie). */
export function obtenerEmpresas() {
  return empresas;
}

/** Solo las empresas a las que tiene acceso el usuario de la sesión. */
export function empresasPermitidas(lista = empresas) {
  return lista.filter((e) => e.permitida);
}

/** Opciones de los filtros de empresa (BarraFiltros): las del usuario. */
export function opcionesEmpresa(lista = empresas) {
  return empresasPermitidas(lista).map((e) => ({ valor: e.slug, texto: e.nombre }));
}

/** Slugs válidos para ?empresa= en la URL (los que el usuario puede filtrar). */
export function slugsPermitidos(lista = empresas) {
  return empresasPermitidas(lista).map((e) => e.slug);
}

/** Empresa elegida por defecto en un formulario nuevo: la primera del usuario. */
export function empresaPorDefecto(lista = empresas) {
  return empresasPermitidas(lista)[0]?.slug ?? "";
}

// Clases de Tailwind completas (Tailwind solo genera las que ve escritas).
// El borde va como sombra interior: no cambia el tamaño de la etiqueta.
const PALETA = [
  "[background:var(--empresa-1-fondo)] text-(--empresa-1-texto) [box-shadow:inset_0_0_0_1px_var(--empresa-1-borde)]",
  "[background:var(--empresa-2-fondo)] text-(--empresa-2-texto) [box-shadow:inset_0_0_0_1px_var(--empresa-2-borde)]",
  "[background:var(--empresa-3-fondo)] text-(--empresa-3-texto) [box-shadow:inset_0_0_0_1px_var(--empresa-3-borde)]",
  "[background:var(--empresa-4-fondo)] text-(--empresa-4-texto) [box-shadow:inset_0_0_0_1px_var(--empresa-4-borde)]",
  "[background:var(--empresa-5-fondo)] text-(--empresa-5-texto) [box-shadow:inset_0_0_0_1px_var(--empresa-5-borde)]",
];

function hash(texto) {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** Posición de la empresa en el orden de alta (-1 si no está en la lista). */
export function posicionEmpresa(slug, lista = empresas) {
  return lista.findIndex((e) => e.slug === slug);
}

/**
 * Clases de color (fondo, texto y borde) de la etiqueta de una empresa.
 * Un slug que todavía no está en la lista (no debería pasar) recibe igual
 * un tono fijo de la paleta, siempre el mismo para ese slug.
 */
export function colorEmpresa(slug, lista = empresas) {
  const i = posicionEmpresa(slug, lista);
  if (i >= 0) return PALETA[i % PALETA.length];
  return PALETA[hash(String(slug || "")) % PALETA.length];
}

/**
 * Slug a partir del nombre ("CorevexSAC" → "corevex"). Si el nombre no está
 * en la lista, devuelve el mismo texto.
 */
export function slugEmpresa(nombre, lista = empresas) {
  return lista.find((e) => e.nombre === nombre)?.slug ?? nombre;
}

/**
 * Nombre corto: sin la forma societaria final ("CorevexSAC" → "Corevex",
 * "Procesos Productivos S.A.C." → "Procesos Productivos").
 */
// En mayúsculas, como se escriben. SAC puede ir pegado al nombre
// ("CorevexSAC"); las demás formas, solo después de un espacio o coma
// (así "NASA" o "Casa" no pierden letras).
const FORMA_SOCIETARIA = /(?:[\s,]+|(?<=[a-z]))S\.?A\.?C\.?$|[\s,]+(?:S\.?A\.?A|S\.?R\.?L|E\.?I\.?R\.?L|S\.?A)\.?$/;

export function nombreCorto(nombre) {
  const texto = String(nombre || "");
  const corto = texto.replace(FORMA_SOCIETARIA, "").trim();
  return corto || texto;
}

/** "CorevexSAC" (o "Corevex" con corto). Si no está en la lista: el slug con mayúscula inicial. */
export function nombreEmpresa(slug, { corto = false, lista = empresas } = {}) {
  const e = lista.find((x) => x.slug === slug);
  if (e) return corto ? nombreCorto(e.nombre) : e.nombre;
  const texto = String(slug || "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
