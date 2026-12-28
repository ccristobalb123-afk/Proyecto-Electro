// ============================================================
// Equipos de baja: reglas de texto compartidas por el borrado definitivo
// (equipos.service.js) y los conteos por tipo (categoriasEquipo.service.js).
// ============================================================

/**
 * true si lo escrito para confirmar es el identificador del equipo (su
 * Código o, si no tiene, su Serial). Misma tolerancia que el diálogo del
 * frontend (ConfirmDialog.jsx): sin exigir mayúsculas ni espacios exactos.
 */
export function confirmaIdentificador(escrito, identificador) {
  const limpiar = (t) => (typeof t === "string" ? t : "").trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
  return limpiar(identificador) !== "" && limpiar(escrito) === limpiar(identificador);
}

/** "4 equipos registrados (1 de baja)", para explicar por qué un tipo no se puede tocar. */
export function textoEquiposRegistrados(total, deBaja) {
  return `${total} ${total === 1 ? "equipo registrado" : "equipos registrados"}${deBaja > 0 ? ` (${deBaja} de baja)` : ""}`;
}
