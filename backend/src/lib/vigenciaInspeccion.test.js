// Pruebas de la vigencia de inspección. En backend/: npm test
// Comprueban la función del backend (la que decide lo que se guarda) y la
// copia del frontend (la que muestra el valor antes de guardar).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as back from "./vigenciaInspeccion.js";
import * as front from "../../../frontend/src/utils/vigenciaInspeccion.js";
import { resolverVencimiento, esVigenciaValida } from "./vigenciaInspeccion.js";

const CASOS = [
  // [inspección, meses, vencimiento esperado, qué prueba]
  ["2026-03-15", 6, "2026-09-15", "meses normales"],
  ["2026-05-10", 1, "2026-06-10", "un mes"],
  ["2026-01-31", 1, "2026-02-28", "fin de mes: 31 ene + 1 en año común"],
  ["2028-01-31", 1, "2028-02-29", "fin de mes: 31 ene + 1 en año bisiesto"],
  ["2026-03-31", 1, "2026-04-30", "31 mar + 1 → 30 abr"],
  ["2026-08-31", 6, "2027-02-28", "31 ago + 6 → fin de febrero del año siguiente"],
  ["2026-05-31", 6, "2026-11-30", "31 may + 6 → 30 nov"],
  ["2028-02-29", 12, "2029-02-28", "29 feb bisiesto + 12 → 28 feb"],
  ["2028-02-29", 48, "2032-02-29", "29 feb bisiesto + 48 → 29 feb (otro bisiesto)"],
  ["2027-02-28", 12, "2028-02-28", "28 feb + 12 no salta al 29 en bisiesto"],
  ["2026-11-27", 12, "2027-11-27", "12 meses"],
  ["2026-11-27", 60, "2031-11-27", "60 meses"],
  ["2026-12-31", 60, "2031-12-31", "60 meses desde fin de año"],
  ["2026-11-15", 2, "2027-01-15", "cambio de año"],
  ["2026-12-01", 1, "2027-01-01", "diciembre + 1 → enero"],
  ["2026-12-31", 2, "2027-02-28", "cambio de año y fin de mes"],
  ["2026-01-01", 12, "2027-01-01", "1 de enero + 12"],
];

for (const [impl, nombre] of [[back, "backend"], [front, "frontend"]]) {
  for (const [dia, meses, esperado, que] of CASOS) {
    test(`${nombre}: ${que} (${dia} + ${meses})`, () => assert.equal(impl.sumarMeses(dia, meses), esperado));
  }
  test(`${nombre}: rechaza fechas inexistentes o mal escritas`, () => {
    for (const malo of ["2026-02-29", "2026-02-30", "2026-13-01", "2026-00-10", "2026-1-5", "15/03/2026", "", null, "2026-03-15T00:00:00Z"]) {
      assert.throws(() => impl.sumarMeses(malo, 6), RangeError, String(malo));
    }
  });
}

test("no depende de la zona horaria del proceso", () => {
  // El cálculo usa solo aritmética de calendario sobre el texto; se
  // comprueba igual con un día que en UTC-5 caería en el anterior.
  const tz = process.env.TZ;
  try {
    for (const zona of ["America/Lima", "UTC", "Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
      process.env.TZ = zona;
      assert.equal(back.sumarMeses("2026-01-31", 1), "2026-02-28", zona);
      assert.equal(back.sumarMeses("2026-12-31", 1), "2027-01-31", zona);
    }
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test("vigencia: enteros de 1 a 60", () => {
  for (const ok of [1, 6, 12, 60]) assert.equal(esVigenciaValida(ok), true, String(ok));
  for (const mal of [0, 61, -1, 1.5, "6", null, undefined, NaN]) assert.equal(esVigenciaValida(mal), false, String(mal));
});

test("resolver: con vigencia y sin fecha → calcula", () => {
  assert.deepEqual(resolverVencimiento({ fechaInspeccion: "2026-01-31", vigenciaMeses: 1 }), { fechaVencimiento: "2026-02-28", manual: false, calculada: "2026-02-28" });
  assert.deepEqual(resolverVencimiento({ fechaInspeccion: "2026-01-31", fechaVencimiento: "", vigenciaMeses: 1 }).manual, false);
});

test("resolver: con vigencia y la misma fecha calculada → no es manual", () => {
  assert.equal(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-09-15", vigenciaMeses: 6 }).manual, false);
});

test("resolver: con vigencia y fecha distinta → manual, posterior a la inspección", () => {
  assert.deepEqual(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-08-01", vigenciaMeses: 6 }), { fechaVencimiento: "2026-08-01", manual: true, calculada: "2026-09-15" });
  assert.ok(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-03-15", vigenciaMeses: 6 }).error, "el mismo día no");
  assert.ok(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-03-01", vigenciaMeses: 6 }).error, "antes no");
  assert.ok(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-02-30", vigenciaMeses: 6 }).error, "fecha inexistente");
});

test("resolver: sin vigencia → como siempre (obligatoria, el mismo día se acepta)", () => {
  assert.ok(resolverVencimiento({ fechaInspeccion: "2026-03-15", vigenciaMeses: null }).error);
  assert.ok(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-03-14", vigenciaMeses: null }).error);
  assert.deepEqual(resolverVencimiento({ fechaInspeccion: "2026-03-15", fechaVencimiento: "2026-03-15", vigenciaMeses: null }), { fechaVencimiento: "2026-03-15", manual: true, calculada: null });
});

test("resolver: fecha de inspección inválida", () => {
  assert.ok(resolverVencimiento({ fechaInspeccion: "2026-02-30", vigenciaMeses: 6 }).error);
});
