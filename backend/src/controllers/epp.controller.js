import * as eppService from "../services/epp.service.js";
import { asyncHandler, validacionFallida } from "../lib/errors.js";
import { generarKardex } from "../lib/kardexEpp.js";

function idDe(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw validacionFallida("Identificador inválido.");
  return id;
}

// ---- Catálogo ----
export const getTipos = asyncHandler(async (req, res) => {
  res.json(await eppService.listarTipos());
});
export const postTipo = asyncHandler(async (req, res) => {
  res.status(201).json(await eppService.crearTipo(req.body));
});
export const patchTipo = asyncHandler(async (req, res) => {
  res.json(await eppService.actualizarTipo(idDe(req), req.body));
});
export const deleteTipo = asyncHandler(async (req, res) => {
  res.json(await eppService.eliminarTipo(idDe(req)));
});

// ---- Trabajadores ----
export const getPersonal = asyncHandler(async (req, res) => {
  res.json(await eppService.listarPersonal(req.query, req.empresasPermitidas));
});

// ---- Entregas ----
export const getEntregas = asyncHandler(async (req, res) => {
  res.json(await eppService.listarEntregas(req.query, req.empresasPermitidas));
});
export const postEntrega = asyncHandler(async (req, res) => {
  res.status(201).json(await eppService.crearEntrega(req.body, req.empresasPermitidas, req.usuario.id));
});
export const patchEntrega = asyncHandler(async (req, res) => {
  res.json(await eppService.actualizarEntrega(idDe(req), req.body, req.empresasPermitidas, req.usuario.id));
});
export const deleteEntrega = asyncHandler(async (req, res) => {
  res.json(await eppService.eliminarEntrega(idDe(req), req.empresasPermitidas, req.usuario.id));
});

// ---- Kardex (.xlsx) ----

/** "Casco de seguridad (Ñ)" → "Casco_de_seguridad_N": solo ASCII para el nombre del archivo. */
function parteDeArchivo(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "EPP";
}

function hoyLocal() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
}

// Kardex_EPP_<tipo | trabajador | empresa>_<AAAA-MM>.xlsx
export const getKardex = asyncHandler(async (req, res) => {
  const { empresa, personal, grupos } = await eppService.datosKardex(req.query, req.empresasPermitidas);
  const fecha = hoyLocal();
  const buffer = await generarKardex({
    empresa,
    grupos,
    responsable: { nombre: req.usuario.nombre, cargo: req.usuario.cargo },
    fecha,
  });
  const sujeto = personal ? personal.nombre : grupos.length === 1 ? grupos[0].titulo : empresa.nombre;
  const archivo = `Kardex_EPP_${parteDeArchivo(sujeto)}_${fecha.slice(0, 7)}.xlsx`;
  res.set({
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${archivo}"; filename*=UTF-8''${encodeURIComponent(archivo)}`,
    "Content-Length": buffer.length,
    "Cache-Control": "no-store",
  });
  res.send(buffer);
});
