import { Router } from "express";
import * as eppController from "../controllers/epp.controller.js";
import { requireAuth, requireModulo } from "../middleware/auth.middleware.js";
import { validar, validarQuery } from "../middleware/validar.js";
import {
  crearTipoEppSchema,
  actualizarTipoEppSchema,
  entregaSchema,
  listarEntregasQuerySchema,
  kardexQuerySchema,
  listarPersonalEppQuerySchema,
} from "../validators/epp.validators.js";

const router = Router();

// Todo el módulo exige el permiso "epp". Cualquiera que lo tenga registra
// entregas y administra el catálogo de tipos; los datos se limitan a sus
// empresas (el catálogo es global).
router.use(requireAuth, requireModulo("epp"));

router.get("/tipos", eppController.getTipos);
router.post("/tipos", validar(crearTipoEppSchema), eppController.postTipo);
router.patch("/tipos/:id", validar(actualizarTipoEppSchema), eppController.patchTipo);
router.delete("/tipos/:id", eppController.deleteTipo);

router.get("/personal", validarQuery(listarPersonalEppQuerySchema), eppController.getPersonal);

router.get("/entregas", validarQuery(listarEntregasQuerySchema), eppController.getEntregas);
router.post("/entregas", validar(entregaSchema), eppController.postEntrega);
router.patch("/entregas/:id", validar(entregaSchema), eppController.patchEntrega);
router.delete("/entregas/:id", eppController.deleteEntrega);

router.get("/kardex", validarQuery(kardexQuerySchema), eppController.getKardex);

export default router;
