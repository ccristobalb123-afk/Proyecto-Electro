// Empresas: nombre visible y color de su etiqueta, en un solo sitio.
//
// El frontend identifica a cada empresa por su slug ("corevex", "electro"),
// el campo único que ya manda el backend (tabla empresas). El color de la
// etiqueta sale de una paleta (--empresa-N-* en tokens.css):
// - las empresas de EMPRESAS, en su orden (el de alta), toman los primeros
//   tonos: CorevexSAC azul claro, ElectroSAC violeta suave;
// - una empresa nueva que todavía no esté acá recibe sola un tono de los
//   que quedan libres, siempre el mismo para su slug, y su nombre visible
//   es el slug con mayúscula inicial hasta que se agregue a la lista.

export const EMPRESAS = [
  { slug: "corevex", nombre: "CorevexSAC", corto: "Corevex" },
  { slug: "electro", nombre: "ElectroSAC", corto: "Electro" },
];

// Nombre visible a partir del slug (se mantiene para quien ya lo usa).
export const NOMBRE_EMPRESA = Object.fromEntries(EMPRESAS.map((e) => [e.slug, e.nombre]));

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

/** Clases de color (fondo, texto y borde) de la etiqueta de una empresa. */
export function colorEmpresa(slug) {
  const i = EMPRESAS.findIndex((e) => e.slug === slug);
  if (i >= 0) return PALETA[i % PALETA.length];
  const libres = PALETA.length - EMPRESAS.length;
  return PALETA[EMPRESAS.length + (hash(String(slug || "")) % libres)];
}

/**
 * Slug a partir del nombre: el usuario que inició sesión trae sus empresas
 * por nombre ("CorevexSAC"). Si el nombre no está en EMPRESAS, devuelve el
 * mismo nombre (su etiqueta recibe igual un color fijo de la paleta).
 */
export function slugEmpresa(nombre) {
  return EMPRESAS.find((e) => e.nombre === nombre)?.slug ?? nombre;
}

/** "CorevexSAC" (o "Corevex" con corto). */
export function nombreEmpresa(slug, { corto = false } = {}) {
  const e = EMPRESAS.find((x) => x.slug === slug);
  if (e) return corto ? e.corto : e.nombre;
  const texto = String(slug || "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
