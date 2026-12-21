import { apiClient, fetchConSesion, ApiError } from "./apiClient";

// Entrega de EPP (módulo "epp"). El backend limita todo a las empresas del
// usuario; el catálogo de tipos es el mismo para todas.

export async function listarTipos({ signal } = {}) {
  return apiClient.get("/epp/tipos", undefined, { signal });
}
export async function crearTipo(datos) {
  return apiClient.post("/epp/tipos", datos);
}
export async function actualizarTipo(id, datos) {
  return apiClient.patch(`/epp/tipos/${id}`, datos);
}
export async function eliminarTipo(id) {
  return apiClient.delete(`/epp/tipos/${id}`);
}

/** Personal con contrato o vínculo en alguna empresa del usuario. */
export async function listarPersonal({ signal } = {}) {
  return apiClient.get("/epp/personal", undefined, { signal });
}

export async function listarEntregas({ empresa, tipo, motivo, estado, desde, hasta, q, signal } = {}) {
  return apiClient.get("/epp/entregas", { empresa, tipo, motivo, estado, desde, hasta, q }, { signal });
}
export async function crearEntrega(datos) {
  return apiClient.post("/epp/entregas", datos);
}
export async function actualizarEntrega(id, datos) {
  return apiClient.patch(`/epp/entregas/${id}`, datos);
}
export async function eliminarEntrega(id) {
  return apiClient.delete(`/epp/entregas/${id}`);
}

function nombreDeArchivo(respuesta) {
  const cd = respuesta.headers.get("content-disposition") || "";
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (utf8) return decodeURIComponent(utf8[1]);
  return /filename="([^"]+)"/i.exec(cd)?.[1] || "Kardex_EPP.xlsx";
}

/**
 * Descarga el kardex (.xlsx con el formato oficial) y lo guarda.
 * Con fetchConSesion (no un <a href>): pasa por la renovación de la sesión.
 * @param {{empresa:string, tipos?:number[], personal?:number, motivo?:string, desde?:string, hasta?:string}} filtros
 */
export async function descargarKardex({ empresa, tipos, personal, motivo, desde, hasta }) {
  const params = new URLSearchParams(
    Object.entries({ empresa, tipos: tipos?.length ? tipos.join(",") : "", personal: personal || "", motivo, desde, hasta }).filter(([, v]) => v)
  );
  const respuesta = await fetchConSesion(`/epp/kardex?${params}`);
  if (!respuesta.ok) {
    let mensaje = "No se pudo generar el kardex.";
    try {
      mensaje = (await respuesta.json())?.error?.message || mensaje;
    } catch {
      /* sin cuerpo JSON */
    }
    throw new ApiError("KARDEX_NO_DISPONIBLE", mensaje, respuesta.status);
  }
  const blob = await respuesta.blob();
  const nombre = nombreDeArchivo(respuesta);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return nombre;
}
