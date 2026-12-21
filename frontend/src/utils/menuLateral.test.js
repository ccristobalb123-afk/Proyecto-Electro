import { test } from "node:test";
import assert from "node:assert/strict";
import { GRUPOS_MENU, encabezadoDe, enSecciones, gruposVisibles, hrefDe, itemActual } from "./menuLateral.js";

const TODOS = ["dashboard", "rrhh", "operaciones", "finanzas", "epp", "administracion"];
const conModulos = (modulos, esSuperAdmin = false) => gruposVisibles(GRUPOS_MENU, { tieneAcceso: (m) => modulos.includes(m), esSuperAdmin });
const resumen = (grupos) => grupos.map((g) => `${g.id}:${g.items.map((i) => i.valor ?? "-").join(",")}`);

test("SuperAdmin: todos los grupos y subsecciones", () => {
  assert.deepEqual(resumen(conModulos(TODOS, true)), [
    "dashboard:-",
    "operaciones:equipos,vehiculos,asignaciones",
    "personas:contratos,cursos,epp,trabajadores,tipos",
    "finanzas:facturas,facturasPagar,gastos",
    "administracion:usuarios,empresas,vigencias",
  ]);
});

test("todos los módulos sin SuperAdmin: Administración queda con solo Usuarios", () => {
  const admin = conModulos(TODOS).find((g) => g.id === "administracion");
  assert.deepEqual(admin.items.map((i) => i.valor), ["usuarios"]);
});

test("uno o dos módulos: sin grupos vacíos", () => {
  assert.deepEqual(resumen(conModulos(["epp"])), ["personas:epp,trabajadores,tipos"]);
  assert.deepEqual(resumen(conModulos(["dashboard", "finanzas"])), ["dashboard:-", "finanzas:facturas,facturasPagar,gastos"]);
  assert.deepEqual(conModulos([]), []);
});

test("enlaces: la pestaña por defecto sin parámetro", () => {
  const items = GRUPOS_MENU.flatMap((g) => g.items);
  assert.deepEqual(items.map(hrefDe), [
    "/dashboard",
    "/operaciones", "/operaciones?tab=vehiculos", "/operaciones?tab=asignaciones",
    "/rrhh", "/rrhh?tab=cursos", "/epp", "/epp?vista=trabajadores", "/epp?vista=tipos",
    "/finanzas", "/finanzas?tab=facturasPagar", "/finanzas?tab=gastos",
    "/administracion", "/administracion?tab=empresas", "/administracion?tab=vigencias",
  ]);
});

test("subsección actual: por la pestaña de la URL, con otros filtros y por defecto", () => {
  const g = conModulos(TODOS, true);
  assert.equal(itemActual(g, "/operaciones", "?tab=vehiculos&unidad=camion").valor, "vehiculos");
  assert.equal(itemActual(g, "/operaciones", "?estado=disponible").valor, "equipos");
  assert.equal(itemActual(g, "/epp", "?vista=trabajadores&q=123").valor, "trabajadores");
  assert.equal(itemActual(g, "/finanzas", "?tab=inventada").valor, "facturas");
  assert.equal(itemActual(g, "/dashboard", "").texto, "Dashboard");
  assert.equal(itemActual(g, "/login", ""), null);
  // Sin SuperAdmin, ?tab=empresas abre Usuarios (la página hace lo mismo).
  assert.equal(itemActual(conModulos(TODOS), "/administracion", "?tab=empresas").valor, "usuarios");
});

test("secciones dentro de Personas solo si se ven las dos", () => {
  const personas = (mods) => conModulos(mods).find((g) => g.id === "personas").items;
  assert.deepEqual(enSecciones(personas(["rrhh", "epp"])).map((s) => s.texto), ["RRHH", "Entrega de EPP"]);
  assert.deepEqual(enSecciones(personas(["rrhh"])).map((s) => s.texto), [null]);
});

test("encabezado: subsección como título, grupo encima y hermanas visibles", () => {
  const super_ = conModulos(TODOS, true);
  const e = encabezadoDe(super_, "/operaciones", "?tab=vehiculos&q=abc");
  assert.deepEqual([e.grupo, e.titulo, e.hermanos.map((i) => i.valor).join()], ["Operaciones", "Vehículos", "equipos,vehiculos,asignaciones"]);
  const epp = encabezadoDe(super_, "/epp", "?vista=tipos");
  assert.deepEqual([epp.grupo, epp.titulo, epp.hermanos.length], ["Entrega de EPP", "Tipos de EPP", 3]);
  assert.equal(encabezadoDe(super_, "/rrhh", "").grupo, "RRHH");
  // Sin SuperAdmin, Administración solo tiene Usuarios: sin selector.
  const admin = encabezadoDe(conModulos(TODOS), "/administracion", "?tab=vigencias");
  assert.deepEqual([admin.titulo, admin.hermanos.length], ["Usuarios", 1]);
  assert.equal(encabezadoDe(super_, "/dashboard", ""), null);
  assert.equal(encabezadoDe(super_, "/login", ""), null);
});
