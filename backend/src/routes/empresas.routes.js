import { Router } from "express";
import * as empresasController from "../controllers/empresas.controller.js";
import { requireAuth, requireSuperAdmin } from "../middleware/auth.middleware.js";
import { validar } from "../middleware/validar.js";
import { crearEmpresaSchema, actualizarEmpresaSchema } from "../validators/empresas.validators.js";

const router = Router();

router.use(requireAuth);

// Cualquier usuario con sesión: la lista para selectores, filtros y
// etiquetas (sin datos fiscales). Ver empresas.service.js.
router.get("/", empresasController.getEmpresas);

// Administración › Empresas: solo SuperAdmin, también para leer.
router.get("/admin", requireSuperAdmin, empresasController.getEmpresasAdmin);
router.post("/", requireSuperAdmin, validar(crearEmpresaSchema), empresasController.postEmpresa);
router.patch("/:id", requireSuperAdmin, validar(actualizarEmpresaSchema), empresasController.patchEmpresa);

export default router;
