import { test } from "node:test";
import assert from "node:assert/strict";
import { documentosAlCambiarTipo, documentosFormDesde, documentosFormVacios, documentosParaEnviar, resumenCambioTipo, validarDocumentos } from "./documentosVehiculo.js";

const doc = (tipo, extra = {}) => ({ id: 1, tipo, fechaEmision: null, fechaVencimiento: "2027-01-01", diasAnticipacion: 30, archivoUrl: "/api/uploads/a.pdf", archivoNombre: "a.pdf", ...extra });
const claves = (documentos, tipo) => documentosParaEnviar(documentos, tipo).map((d) => d.tipo);

test("alta: el Brazo se marca al elegir Grúa, se puede desmarcar y no queda en otro tipo", () => {
  const grua = documentosAlCambiarTipo(documentosFormVacios(), "Grúa");
  assert.deepEqual(claves(grua, "Grúa"), ["SOAT", "TARJETA_PROPIEDAD", "BRAZO_HIDRAULICO"]);
  assert.deepEqual(validarDocumentos(grua, "Grúa"), {});
  grua.BRAZO_HIDRAULICO.marcado = false;
  assert.deepEqual(claves(grua, "Grúa"), ["SOAT", "TARJETA_PROPIEDAD"]);
  assert.equal(documentosAlCambiarTipo(grua, "Camión").BRAZO_HIDRAULICO.marcado, false);
});

test("camión → grúa: el Brazo queda pendiente y lo demás se mantiene", () => {
  const form = documentosAlCambiarTipo(documentosFormDesde({ documentos: [doc("SOAT")], documentosOtroTipo: [] }), "Grúa", "Camión");
  const r = resumenCambioTipo(form, "Grúa");
  assert.deepEqual([r.mantienen, r.pendientes, r.otroTipo, r.eliminan], [["SOAT"], ["Brazo Hidráulico"], [], []]);
});

test("una grúa existente sin Brazo no cambia al ir y volver de tipo en el formulario", () => {
  const original = documentosFormDesde({ documentos: [doc("SOAT")], documentosOtroTipo: [] });
  const vuelta = documentosAlCambiarTipo(documentosAlCambiarTipo(original, "Camión", "Grúa"), "Grúa", "Grúa");
  assert.deepEqual(claves(vuelta, "Grúa"), ["SOAT"]);
});

test("grúa → camión: el Brazo no se envía y se anuncia como conservado", () => {
  const form = documentosAlCambiarTipo(documentosFormDesde({ documentos: [doc("SOAT"), doc("BRAZO_HIDRAULICO")], documentosOtroTipo: [] }), "Camión", "Grúa");
  assert.deepEqual(claves(form, "Camión"), ["SOAT"]);
  assert.deepEqual(resumenCambioTipo(form, "Camión").otroTipo, ["Brazo Hidráulico"]);
});

test("de vuelta a grúa: el Brazo conservado vuelve a contar con sus datos", () => {
  const form = documentosAlCambiarTipo(documentosFormDesde({ documentos: [], documentosOtroTipo: [doc("BRAZO_HIDRAULICO")] }), "Grúa", "Camión");
  assert.equal(documentosParaEnviar(form, "Grúa")[0].fechaVencimiento, "2027-01-01");
  assert.deepEqual(resumenCambioTipo(form, "Grúa").vuelven, ["Brazo Hidráulico"]);
});
