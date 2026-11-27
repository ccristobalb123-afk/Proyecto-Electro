import { apiClient } from "./apiClient";

// Administración > "Vigencias de inspección" (solo SuperAdmin: el backend
// responde 403 a cualquier otro usuario).
export async function listarVigencias({ signal } = {}) {
  return apiClient.get("/vigencias-inspeccion", undefined, { signal });
}

/** vigenciaMeses: entero de 1 a 60, o null para quitarla. */
export async function actualizarVigencia(tipoId, vigenciaMeses) {
  return apiClient.patch(`/vigencias-inspeccion/${tipoId}`, { vigenciaMeses });
}
