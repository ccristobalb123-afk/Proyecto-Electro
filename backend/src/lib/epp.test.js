// Pruebas de las reglas de Entrega de EPP (lib/epp.js).
// Correr: npm test (en backend/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolverRenovacion, idsDeUltimas, estadoEntrega, DIAS_AVISO_EPP } from "./epp.js";

test("renovación: se calcula con la vida útil, se corrige a mano o se quita", () => {
  const base = { fechaEntrega: "2026-01-31", vidaUtilMeses: 1 };
  assert.deepEqual(resolverRenovacion(base), { fechaRenovacion: "2026-02-28", manual: false });
  assert.deepEqual(resolverRenovacion({ ...base, fechaRenovacion: "2026-02-28" }), { fechaRenovacion: "2026-02-28", manual: false });
  assert.deepEqual(resolverRenovacion({ ...base, fechaRenovacion: "2026-03-15" }), { fechaRenovacion: "2026-03-15", manual: true });
  assert.deepEqual(resolverRenovacion({ ...base, fechaRenovacion: null }), { fechaRenovacion: null, manual: true });
  assert.match(resolverRenovacion({ ...base, fechaRenovacion: "2026-01-31" }).error, /posterior/);
  assert.match(resolverRenovacion({ ...base, fechaRenovacion: "2026-02-30" }).error, /inválida/);
  assert.match(resolverRenovacion({ ...base, fechaEntrega: "2026-13-01" }).error, /inválida/);
});

test("renovación sin vida útil: opcional, escrita a mano", () => {
  const base = { fechaEntrega: "2026-12-05", vidaUtilMeses: null };
  assert.deepEqual(resolverRenovacion(base), { fechaRenovacion: null, manual: false });
  assert.deepEqual(resolverRenovacion({ ...base, fechaRenovacion: null }), { fechaRenovacion: null, manual: false });
  assert.deepEqual(resolverRenovacion({ ...base, fechaRenovacion: "2027-01-05" }), { fechaRenovacion: "2027-01-05", manual: true });
});

test("última entrega por trabajador + tipo + empresa", () => {
  const d = (s) => new Date(`${s}T00:00:00Z`);
  const lista = [
    { id: 1, personalId: 7, tipoEppId: 1, empresaId: 3, fechaEntrega: d("2026-01-10") },
    { id: 2, personalId: 7, tipoEppId: 1, empresaId: 3, fechaEntrega: d("2026-06-10") }, // más nueva
    { id: 5, personalId: 7, tipoEppId: 1, empresaId: 3, fechaEntrega: d("2026-03-01") }, // registrada después, pero anterior
    { id: 3, personalId: 7, tipoEppId: 2, empresaId: 3, fechaEntrega: d("2026-01-10") }, // otro tipo
    { id: 4, personalId: 7, tipoEppId: 1, empresaId: 1, fechaEntrega: d("2026-01-10") }, // otra empresa
    { id: 8, personalId: 9, tipoEppId: 1, empresaId: 3, fechaEntrega: d("2026-02-02") },
    { id: 9, personalId: 9, tipoEppId: 1, empresaId: 3, fechaEntrega: d("2026-02-02") }, // mismo día: la de id mayor
  ];
  assert.deepEqual([...idsDeUltimas(lista)].sort((a, b) => a - b), [2, 3, 4, 9]);
});

test("estado de una entrega", () => {
  const dia = (n) => {
    const h = new Date();
    return new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate() + n));
  };
  assert.equal(estadoEntrega({ fechaRenovacion: dia(-1) }, false), "reemplazada");
  assert.equal(estadoEntrega({ fechaRenovacion: null }, true), "sinrenovacion");
  assert.equal(estadoEntrega({ fechaRenovacion: dia(-1) }, true), "vencido");
  assert.equal(estadoEntrega({ fechaRenovacion: dia(0) }, true), "porvencer");
  assert.equal(estadoEntrega({ fechaRenovacion: dia(DIAS_AVISO_EPP) }, true), "porvencer");
  assert.equal(estadoEntrega({ fechaRenovacion: dia(DIAS_AVISO_EPP + 1) }, true), "vigente");
});
