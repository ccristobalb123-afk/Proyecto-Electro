import { test } from "node:test";
import assert from "node:assert/strict";
import { CLAVES_DOCUMENTO, correspondeAlTipo } from "./documentosVehiculo.js";

test("solo el Brazo Hidráulico y la Canastilla dependen del tipo: corresponden a las grúas", () => {
  for (const tipo of ["CAMIONETA", "CAMION", "MINIVAN", "AUTO"]) {
    assert.deepEqual(CLAVES_DOCUMENTO.filter((c) => !correspondeAlTipo(c, tipo)), ["BRAZO_HIDRAULICO", "CANASTILLA"]);
  }
  assert.ok(CLAVES_DOCUMENTO.every((c) => correspondeAlTipo(c, "GRUA")));
});

test("un documento del sistema anterior (sin clave) no corresponde a ninguno", () => {
  assert.equal(correspondeAlTipo(null, "GRUA"), false);
});
