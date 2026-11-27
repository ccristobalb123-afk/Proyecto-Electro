import { Router } from "express";
import * as categoriasController from "../controllers/categoriasEquipo.controller.js";
import { requireAuth, requireModulo, requireSuperAdmin } from "../middleware/auth.middleware.js";
import { validar } from "../middleware/validar.js";
import { vigenciaInspeccionSchema } from "../validators/operaciones.validators.js";

// Administración > "Vigencias de inspección": meses de vigencia de cada
// tipo de equipo. Solo SuperAdmin, también para leer (un usuario con
// Administración que no es SuperAdmin recibe 403 aunque llame directo).
const router = Router();

router.use(requireAuth, requireModulo("administracion"), requireSuperAdmin);

router.get("/", categoriasController.getVigencias);
router.patch("/:id", validar(vigenciaInspeccionSchema), categoriasController.patchVigencia);

export default router;
