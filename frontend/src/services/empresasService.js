import { apiClient } from "./apiClient";

// Lista para selectores, filtros y etiquetas (cualquier usuario con sesión).
export async function listarEmpresas({ signal } = {}) {
  return apiClient.get("/empresas", undefined, { signal });
}

// Administración › Empresas (solo SuperAdmin): con datos fiscales.
export async function listarEmpresasAdmin({ signal } = {}) {
  return apiClient.get("/empresas/admin", undefined, { signal });
}

export async function crearEmpresa({ nombre, slug, razonSocial, ruc, domicilio, actividadEconomica }) {
  return apiClient.post("/empresas", { nombre, slug, razonSocial, ruc, domicilio, actividadEconomica });
}

export async function actualizarEmpresa(id, { nombre, slug, razonSocial, ruc, domicilio, actividadEconomica }) {
  return apiClient.patch(`/empresas/${id}`, { nombre, slug, razonSocial, ruc, domicilio, actividadEconomica });
}
