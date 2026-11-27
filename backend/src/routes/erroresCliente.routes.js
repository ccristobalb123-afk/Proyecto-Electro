import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { validar } from "../middleware/validar.js";
import { verificarAccessToken } from "../lib/jwt.js";
import { NOMBRE_COOKIE_ACCESS } from "../lib/cookies.js";
import { ipCliente } from "../lib/seguridad.js";

// ============================================================
// POST /api/errores-cliente: errores de pantalla del navegador (los que
// atrapa un error boundary de React) como una línea "ERROR_CLIENTE {json}"
// en el log de PM2, igual que AUDITORIA. Sin esto, una pantalla que se
// rompía en el celular de alguien no dejaba ningún rastro en el servidor.
//
// Solo se aceptan 4 campos de texto cortos (~2 KB en total). Nunca se
// guardan cookies, tokens, cuerpos de formularios ni la query de la URL;
// en el texto se tapan correos, números largos (DNI, teléfonos, cuentas)
// y cosas con forma de token. Funciona sin sesión (un error en el login),
// con su propio límite.
// ============================================================

const router = Router();

// Quién lo manda, si tiene sesión: solo el id del token de acceso (firma
// válida y vigente), sin ir a la base. Es para el log, no da acceso a nada.
function usuarioDelToken(req) {
  const token = req.cookies?.[NOMBRE_COOKIE_ACCESS];
  if (!token) return null;
  try {
    return verificarAccessToken(token).sub ?? null;
  } catch {
    return null;
  }
}

function identificar(req, res, next) {
  req.usuarioIdErrorCliente = usuarioDelToken(req);
  next();
}

// 10 cada 15 minutos: por usuario si tiene sesión, por IP si no. Un error
// que se repite en bucle no llena el log (el frontend además no manda dos
// veces el mismo error en la misma carga de página).
const limiteErroresCliente = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.usuarioIdErrorCliente ? `errores-cliente:usuario:${req.usuarioIdErrorCliente}` : `errores-cliente:ip:${ipCliente(req)}`),
  handler: (req, res) => {
    res.status(429).json({ ok: false, error: { code: "DEMASIADOS_INTENTOS", message: "Demasiados reportes de error. Espera unos minutos." } });
  },
});

const texto = (max) => z.string().max(max * 4).transform((s) => s.slice(0, max));

const errorClienteSchema = z
  .object({
    mensaje: texto(300),
    // Pila de componentes de React (solo nombres) o la pila del error, recortada.
    pila: texto(1200).optional(),
    // Solo la ruta: si viene con ?query o #hash, se corta.
    ruta: texto(200).transform((r) => r.split(/[?#]/)[0]),
    version: z.string().max(40).regex(/^[\w.-]*$/, "Versión inválida."),
  })
  .strict();

// Datos personales o secretos que podrían colarse en un mensaje de error.
const TAPAR = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[correo]"],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[token]"], // JWT
  [/\b(bearer|token|clave|password|contraseña)\s*[:=]?\s*\S+/gi, "$1 [oculto]"],
  [/\b[a-f0-9]{32,}\b/gi, "[hex]"],
  [/\d{8,}/g, "[número]"],
  [/\?[^\s)"']*/g, ""], // query de cualquier URL que aparezca en la pila
];
const tapar = (s) => TAPAR.reduce((acc, [patron, reemplazo]) => acc.replace(patron, reemplazo), s);

router.post("/", identificar, limiteErroresCliente, validar(errorClienteSchema), (req, res) => {
  const { mensaje, pila, ruta, version } = req.body;
  const evento = {
    fecha: new Date().toISOString(),
    usuarioId: req.usuarioIdErrorCliente,
    ruta: tapar(ruta),
    version,
    mensaje: tapar(mensaje),
    ...(pila ? { pila: tapar(pila) } : {}),
  };
  console.log("ERROR_CLIENTE " + JSON.stringify(evento));
  res.status(204).end();
});

export default router;
