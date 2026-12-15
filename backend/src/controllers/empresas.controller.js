import * as empresasService from "../services/empresas.service.js";
import { asyncHandler, validacionFallida } from "../lib/errors.js";

export const getEmpresas = asyncHandler(async (req, res) => {
  res.json(await empresasService.listarEmpresas(req.empresasPermitidas));
});

export const getEmpresasAdmin = asyncHandler(async (req, res) => {
  res.json(await empresasService.listarEmpresasAdmin());
});

export const postEmpresa = asyncHandler(async (req, res) => {
  res.status(201).json(await empresasService.crearEmpresa(req.body, req.usuario.id));
});

export const patchEmpresa = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw validacionFallida("Identificador de empresa inválido.");
  res.json(await empresasService.actualizarEmpresa(id, req.body));
});
