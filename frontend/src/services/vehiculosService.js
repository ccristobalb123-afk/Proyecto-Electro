import { apiClient } from "./apiClient";

export const TIPOS_UNIDAD = ["Camioneta", "Camión", "Minivan", "Grúa", "Auto"];

export async function listarVehiculos({ empresa, tipoUnidad, q, signal } = {}) {
  return apiClient.get("/vehiculos", { empresa, tipoUnidad, q }, { signal });
}

// Catálogo y formulario de documentos: en utils (sin red, con pruebas).
export * from "../utils/documentosVehiculo.js";

export async function crearVehiculo({ placa, tipoUnidad, empresa, cuadrilla, documentos }) {
  return apiClient.post("/vehiculos", { placa, tipoUnidad, empresa, cuadrilla, documentos });
}

// Placa, tipo de unidad, cuadrilla y la lista COMPLETA de documentos que
// aplican — no la empresa (ver nota en vehiculos.service.js del backend).
// tipoUnidadAnterior: el que tenía al abrir el formulario; si otra persona
// lo cambió mientras tanto, el backend responde 409.
export async function actualizarVehiculo(vehiculoId, { placa, tipoUnidad, tipoUnidadAnterior, cuadrilla, documentos }) {
  return apiClient.patch(`/vehiculos/${vehiculoId}`, { placa, tipoUnidad, tipoUnidadAnterior, cuadrilla, documentos });
}

export async function eliminarVehiculo(vehiculoId) {
  return apiClient.delete(`/vehiculos/${vehiculoId}`);
}

// El documento se identifica por su id real (no por posición en el
// array — la posición puede cambiar de orden, el id nunca).
export async function actualizarDocumento(vehiculoId, documentoId, datos) {
  return apiClient.patch(`/vehiculos/${vehiculoId}/documentos/${documentoId}`, datos);
}

export async function obtenerHistorial(placa, { signal } = {}) {
  return apiClient.get(`/vehiculos/${placa}/historial`, undefined, { signal });
}

// "12/03/2027" a partir de "2027-03-12", sin pasar por la zona horaria
// (new Date("2027-03-12") en Perú mostraría el día anterior).
export function fechaCorta(iso) {
  if (!iso) return null;
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
