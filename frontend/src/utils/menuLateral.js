// Menú lateral (components/layout/MenuLateral.jsx): qué grupos y
// subsecciones ve cada usuario y cuál es la actual. Sin React, para poder
// probarlo con node --test (menuLateral.test.js).

/* Grupos del menú. `modulo`: el permiso de la página (useAuth().tieneAcceso);
   `soloSuperAdmin`: la pestaña que la página solo muestra al SuperAdmin;
   `param` / `valor`: la pestaña en la URL; `porDefecto`: la que abre la
   página sin parámetro (o con uno que no conoce). `seccion` agrupa dentro
   de Personas, cuando se ven las dos (RRHH y Entrega de EPP). */
export const GRUPOS_MENU = [
  { id: "dashboard", texto: "Dashboard", items: [{ texto: "Dashboard", ruta: "/dashboard", modulo: "dashboard" }] },
  {
    id: "operaciones",
    texto: "Operaciones",
    items: [
      { texto: "Equipos", ruta: "/operaciones", modulo: "operaciones", param: "tab", valor: "equipos", porDefecto: true },
      { texto: "Vehículos", ruta: "/operaciones", modulo: "operaciones", param: "tab", valor: "vehiculos" },
      { texto: "Asignaciones", ruta: "/operaciones", modulo: "operaciones", param: "tab", valor: "asignaciones" },
    ],
  },
  {
    id: "personas",
    texto: "Personas",
    items: [
      { texto: "Contratos", ruta: "/rrhh", modulo: "rrhh", param: "tab", valor: "contratos", porDefecto: true, seccion: "RRHH" },
      { texto: "Cursos / EMO", ruta: "/rrhh", modulo: "rrhh", param: "tab", valor: "cursos", seccion: "RRHH" },
      { texto: "Por EPP", ruta: "/epp", modulo: "epp", param: "vista", valor: "epp", porDefecto: true, seccion: "Entrega de EPP" },
      { texto: "Por trabajador", ruta: "/epp", modulo: "epp", param: "vista", valor: "trabajadores", seccion: "Entrega de EPP" },
      { texto: "Tipos de EPP", ruta: "/epp", modulo: "epp", param: "vista", valor: "tipos", seccion: "Entrega de EPP" },
    ],
  },
  {
    id: "finanzas",
    texto: "Finanzas",
    items: [
      { texto: "Facturas", ruta: "/finanzas", modulo: "finanzas", param: "tab", valor: "facturas", porDefecto: true },
      { texto: "Facturas por pagar", ruta: "/finanzas", modulo: "finanzas", param: "tab", valor: "facturasPagar" },
      { texto: "Gastos", ruta: "/finanzas", modulo: "finanzas", param: "tab", valor: "gastos" },
    ],
  },
  {
    id: "administracion",
    texto: "Administración",
    items: [
      { texto: "Usuarios", ruta: "/administracion", modulo: "administracion", param: "tab", valor: "usuarios", porDefecto: true },
      { texto: "Empresas", ruta: "/administracion", modulo: "administracion", param: "tab", valor: "empresas", soloSuperAdmin: true },
      { texto: "Vigencias de inspección", ruta: "/administracion", modulo: "administracion", param: "tab", valor: "vigencias", soloSuperAdmin: true },
    ],
  },
];

/** El enlace de una subsección: la pestaña por defecto va sin parámetro. */
export function hrefDe(item) {
  return item.param && !item.porDefecto ? `${item.ruta}?${item.param}=${item.valor}` : item.ruta;
}

/** Los grupos con solo lo que el usuario puede ver; sin grupos vacíos. */
export function gruposVisibles(grupos, { tieneAcceso, esSuperAdmin }) {
  return grupos
    .map((g) => ({ ...g, items: g.items.filter((i) => tieneAcceso(i.modulo) && (!i.soloSuperAdmin || esSuperAdmin)) }))
    .filter((g) => g.items.length > 0);
}

/**
 * La subsección de la URL actual entre las visibles: la de su pestaña o,
 * si la pestaña no está (o no es una de las visibles), la de por defecto
 * de esa página (lo mismo que abre la página).
 */
export function itemActual(grupos, pathname, search) {
  const deLaRuta = grupos.flatMap((g) => g.items).filter((i) => i.ruta === pathname);
  if (deLaRuta.length === 0) return null;
  const params = new URLSearchParams(search);
  return deLaRuta.find((i) => i.param && params.get(i.param) === i.valor) || deLaRuta.find((i) => i.porDefecto) || deLaRuta[0];
}

/** Las subsecciones en bloques por `seccion`, solo si hay más de una. */
export function enSecciones(items) {
  const secciones = [];
  for (const item of items) {
    const ultima = secciones[secciones.length - 1];
    if (ultima && ultima.texto === item.seccion) ultima.items.push(item);
    else secciones.push({ texto: item.seccion, items: [item] });
  }
  return secciones.length > 1 ? secciones : [{ texto: null, items }];
}

/**
 * Encabezado de la página (AppShell): la subsección actual como título,
 * su grupo encima (en Personas, su sección: «RRHH» o «Entrega de EPP») y
 * las subsecciones hermanas de la misma página que el usuario puede ver,
 * para el selector del título en tablet y celular. null en páginas sin
 * subsecciones (Dashboard) o fuera del menú.
 */
export function encabezadoDe(grupos, pathname, search) {
  const actual = itemActual(grupos, pathname, search);
  if (!actual?.param) return null;
  const grupo = grupos.find((g) => g.items.includes(actual));
  return {
    grupo: actual.seccion ?? grupo.texto,
    titulo: actual.texto,
    actual,
    hermanos: grupo.items.filter((i) => i.ruta === actual.ruta),
  };
}
