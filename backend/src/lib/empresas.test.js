// Pruebas de las empresas editables. En backend/: npm test
// Reglas del backend (slug, datos fiscales) y de la lista del frontend
// (colores en orden de alta, nombre corto, selectores con las permitidas).
import { test } from "node:test";
import assert from "node:assert/strict";
import { slugValido, textoOpcional } from "./empresas.js";
import { crearEmpresaSchema } from "../validators/empresas.validators.js";
import * as front from "../../../frontend/src/utils/empresas.js";

test("slug: minúsculas, números y guiones simples, de 2 a 30", () => {
  for (const ok of ["corevex", "electro", "procesos-productivos", "pp2", "a1"]) assert.equal(slugValido(ok), true, ok);
  for (const mal of ["", "a", "Corevex", "con espacio", "-pp", "pp-", "pp--x", "ñandu", "x".repeat(31), null, 5]) {
    assert.equal(slugValido(mal), false, String(mal));
  }
});

test("texto opcional: vacío o solo espacios se guarda como NULL", () => {
  assert.equal(textoOpcional(""), null);
  assert.equal(textoOpcional("   "), null);
  assert.equal(textoOpcional(null), null);
  assert.equal(textoOpcional(undefined), undefined);
  assert.equal(textoOpcional("  Calle   Villarreal 555 "), "Calle Villarreal 555");
});

const base = { nombre: "Procesos Productivos SAC", slug: "procesos-productivos" };

test("alta de empresa: datos válidos se normalizan", async () => {
  const r = await crearEmpresaSchema.safeParseAsync({
    ...base,
    nombre: "  Procesos   Productivos SAC ",
    slug: " Procesos-Productivos ",
    razonSocial: "PROCESOS PRODUCTIVOS SAC",
    ruc: "20504874401",
    domicilio: "",
    actividadEconomica: "9609-Otras Actividades de Servicios Personales N.C.P",
  });
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
  assert.equal(r.data.nombre, "Procesos Productivos SAC");
  assert.equal(r.data.slug, "procesos-productivos");
  assert.equal(r.data.domicilio, null);
  assert.equal(r.data.ruc, "20504874401");
});

test("alta de empresa: RUC con dígito verificador mal → 400", async () => {
  const r = await crearEmpresaSchema.safeParseAsync({ ...base, ruc: "20504874402" });
  assert.equal(r.success, false);
  assert.match(r.error.issues[0].message, /RUC no es válido/);
});

test("alta de empresa: RUC vacío es válido (opcional)", async () => {
  const r = await crearEmpresaSchema.safeParseAsync({ ...base, ruc: "" });
  assert.equal(r.success, true);
  assert.equal(r.data.ruc, null);
});

test("alta de empresa: slug inválido o nombre vacío → 400", async () => {
  assert.equal((await crearEmpresaSchema.safeParseAsync({ ...base, slug: "con espacio" })).success, false);
  assert.equal((await crearEmpresaSchema.safeParseAsync({ ...base, nombre: " " })).success, false);
  assert.equal((await crearEmpresaSchema.safeParseAsync({ ...base, razonSocial: "x".repeat(151) })).success, false);
});

// ---- Frontend: utils/empresas.js ----
const LISTA = [
  { id: 1, slug: "corevex", nombre: "CorevexSAC", permitida: true },
  { id: 2, slug: "electro", nombre: "ElectroSAC", permitida: true },
  { id: 3, slug: "procesos-productivos", nombre: "Procesos Productivos SAC", permitida: false },
];

test("colores: en orden de alta, Corevex 1.º y Electro 2.º como siempre", () => {
  assert.match(front.colorEmpresa("corevex", LISTA), /--empresa-1-fondo/);
  assert.match(front.colorEmpresa("electro", LISTA), /--empresa-2-fondo/);
  assert.match(front.colorEmpresa("procesos-productivos", LISTA), /--empresa-3-fondo/);
  // El color no depende de a qué empresas tiene acceso el usuario.
  const soloElectro = LISTA.map((e) => ({ ...e, permitida: e.slug === "electro" }));
  assert.equal(front.colorEmpresa("electro", soloElectro), front.colorEmpresa("electro", LISTA));
});

test("nombres: completo, corto y slug a partir del nombre", () => {
  assert.equal(front.nombreEmpresa("corevex", { lista: LISTA }), "CorevexSAC");
  assert.equal(front.nombreEmpresa("corevex", { corto: true, lista: LISTA }), "Corevex");
  assert.equal(front.nombreEmpresa("electro", { corto: true, lista: LISTA }), "Electro");
  assert.equal(front.nombreEmpresa("procesos-productivos", { corto: true, lista: LISTA }), "Procesos Productivos");
  assert.equal(front.nombreCorto("Minera Andina S.A.C."), "Minera Andina");
  assert.equal(front.nombreCorto("Casa"), "Casa");
  assert.equal(front.nombreCorto("NASA"), "NASA");
  assert.equal(front.slugEmpresa("ElectroSAC", LISTA), "electro");
});

test("selectores y filtros: solo las empresas del usuario, en orden de alta", () => {
  assert.deepEqual(front.slugsPermitidos(LISTA), ["corevex", "electro"]);
  assert.deepEqual(front.opcionesEmpresa(LISTA), [
    { valor: "corevex", texto: "CorevexSAC" },
    { valor: "electro", texto: "ElectroSAC" },
  ]);
  assert.equal(front.empresaPorDefecto(LISTA), "corevex");
  assert.equal(front.empresaPorDefecto([]), "");
});

test("la lista compartida avisa a los suscriptores al cambiar", () => {
  let avisos = 0;
  const quitar = front.suscribirEmpresas(() => avisos++);
  front.establecerEmpresas(LISTA);
  assert.equal(front.obtenerEmpresas(), LISTA);
  quitar();
  front.establecerEmpresas([]);
  assert.equal(avisos, 1);
});
