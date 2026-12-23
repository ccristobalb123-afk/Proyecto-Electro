import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGO_DOCUMENTOS as CATALOGO_BACKEND } from "../../../backend/src/lib/documentosVehiculo.js";
import { CATALOGO_DOCUMENTOS, documentosAlCambiarTipo, documentosFormDesde, documentosFormVacios, documentosParaEnviar, resumenCambioTipo, validarDocumentos } from "./documentosVehiculo.js";

const doc = (tipo, extra = {}) => ({ id: 1, tipo, fechaEmision: null, fechaVencimiento: "2027-01-01", diasAnticipacion: 30, archivoUrl: "/api/uploads/a.pdf", archivoNombre: "a.pdf", ...extra });
const claves = (documentos, tipo) => documentosParaEnviar(documentos, tipo).map((d) => d.tipo);

test("el catálogo es el mismo que el del backend (claves, nombres, orden y reglas)", () => {
  const comparable = (catalogo) => catalogo.map(({ clave, nombre, vence, soloGrua }) => ({ clave, nombre, vence, soloGrua: !!soloGrua }));
  assert.deepEqual(comparable(CATALOGO_DOCUMENTOS), comparable(CATALOGO_BACKEND));
});

test("alta: Brazo y Canastilla se marcan al elegir Grúa, se pueden desmarcar y no quedan en otro tipo", () => {
  const grua = documentosAlCambiarTipo(documentosFormVacios(), "Grúa");
  assert.deepEqual(claves(grua, "Grúa"), ["SOAT", "TARJETA_PROPIEDAD", "BRAZO_HIDRAULICO", "CANASTILLA"]);
  assert.deepEqual(validarDocumentos(grua, "Grúa"), {});
  grua.CANASTILLA.marcado = false;
  assert.deepEqual(claves(grua, "Grúa"), ["SOAT", "TARJETA_PROPIEDAD", "BRAZO_HIDRAULICO"]);
  const camion = documentosAlCambiarTipo(grua, "Camión");
  assert.deepEqual([camion.BRAZO_HIDRAULICO.marcado, camion.CANASTILLA.marcado], [false, false]);
});

test("camión → grúa: Brazo y Canastilla quedan pendientes y lo demás se mantiene", () => {
  const form = documentosAlCambiarTipo(documentosFormDesde({ documentos: [doc("SOAT")], documentosOtroTipo: [] }), "Grúa", "Camión");
  const r = resumenCambioTipo(form, "Grúa");
  assert.deepEqual([r.mantienen, r.pendientes, r.otroTipo, r.eliminan], [["SOAT"], ["Brazo Hidráulico", "Canastilla"], [], []]);
});

test("una grúa existente sin Brazo ni Canastilla no cambia al ir y volver de tipo en el formulario", () => {
  const original = documentosFormDesde({ documentos: [doc("SOAT")], documentosOtroTipo: [] });
  const vuelta = documentosAlCambiarTipo(documentosAlCambiarTipo(original, "Camión", "Grúa"), "Grúa", "Grúa");
  assert.deepEqual(claves(vuelta, "Grúa"), ["SOAT"]);
});

test("grúa → camión: Brazo y Canastilla no se envían y se anuncian como conservados", () => {
  const form = documentosAlCambiarTipo(documentosFormDesde({ documentos: [doc("SOAT"), doc("BRAZO_HIDRAULICO"), doc("CANASTILLA", { id: 2 })], documentosOtroTipo: [] }), "Camión", "Grúa");
  assert.deepEqual(claves(form, "Camión"), ["SOAT"]);
  assert.deepEqual(resumenCambioTipo(form, "Camión").otroTipo, ["Brazo Hidráulico", "Canastilla"]);
});

test("de vuelta a grúa: la Canastilla conservada vuelve a contar y el Brazo que faltaba queda pendiente", () => {
  const form = documentosAlCambiarTipo(documentosFormDesde({ documentos: [], documentosOtroTipo: [doc("CANASTILLA")] }), "Grúa", "Camión");
  assert.equal(documentosParaEnviar(form, "Grúa").find((d) => d.tipo === "CANASTILLA").fechaVencimiento, "2027-01-01");
  const r = resumenCambioTipo(form, "Grúa");
  assert.deepEqual([r.vuelven, r.pendientes], [["Canastilla"], ["Brazo Hidráulico"]]);
});
