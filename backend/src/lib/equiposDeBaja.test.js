// Pruebas de lib/equiposDeBaja.js. Correr: npm test (en backend/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmaIdentificador, textoEquiposRegistrados } from "./equiposDeBaja.js";

test("confirmar el borrado: solo con el identificador del equipo", () => {
  assert.equal(confirmaIdentificador("ITM-1019-2025", "ITM-1019-2025"), true);
  assert.equal(confirmaIdentificador("  itm-1019-2025 ", "ITM-1019-2025"), true);
  assert.equal(confirmaIdentificador("AB  12", "ab 12"), true);
  for (const malo of ["ITM-1019-202", "ITM-1019-20255", "ITM 1019 2025", "", undefined, null, 5, ["ITM-1019-2025"]]) {
    assert.equal(confirmaIdentificador(malo, "ITM-1019-2025"), false);
  }
  assert.equal(confirmaIdentificador("", ""), false);
  assert.equal(confirmaIdentificador(undefined, null), false);
});

test("conteo de equipos: indica los de baja solo si hay", () => {
  assert.equal(textoEquiposRegistrados(1, 0), "1 equipo registrado");
  assert.equal(textoEquiposRegistrados(4, 1), "4 equipos registrados (1 de baja)");
  assert.equal(textoEquiposRegistrados(1, 1), "1 equipo registrado (1 de baja)");
});
