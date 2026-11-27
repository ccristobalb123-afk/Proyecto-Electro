import net from "node:net";
import rateLimit from "express-rate-limit";
import { ipCliente, registrarEventoAuditoria } from "../lib/seguridad.js";
import { usuarioDeMfaPendingTokenAunqueVencido } from "../lib/jwt.js";

// ============================================================
// Límites de intentos. Los contadores viven en memoria del proceso: se
// reinician al reiniciar PM2 (hay un solo proceso; no hace falta Redis).
// ============================================================

const MINUTO = 60 * 1000;

/**
 * Clave de IP para los límites: las IPv4 por dirección completa; las IPv6
 * por su red /64 (los primeros 4 grupos). Cada casa u oficina con IPv6
 * recibe al menos una /64 entera, así que, sin agrupar, bastaba con cambiar
 * la parte final de la dirección para tener un contador nuevo en cada
 * intento. Una IPv4 escrita como IPv6 (::ffff:1.2.3.4) cuenta como IPv4.
 */
export function claveDeIp(ip) {
  const limpia = String(ip ?? "").split("%")[0].trim();
  if (net.isIPv4(limpia)) return limpia;
  if (!net.isIPv6(limpia)) return limpia;
  const mapeada = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(limpia);
  if (mapeada && net.isIPv4(mapeada[1])) return mapeada[1];
  return `${gruposIpv6(limpia).slice(0, 4).join(":")}::/64`;
}

// Los 8 grupos de una IPv6 válida, sin abreviar ("2001:db8::1" →
// ["2001","db8","0","0","0","0","0","1"]); admite una IPv4 al final.
function gruposIpv6(ip) {
  let texto = ip.toLowerCase();
  const ipv4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(texto);
  if (ipv4) {
    const [a, b, c, d] = ipv4[1].split(".").map(Number);
    texto = texto.slice(0, -ipv4[1].length) + `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [izquierda, derecha] = texto.split("::");
  const partes = (s) => (s ? s.split(":") : []);
  const grupos =
    derecha === undefined
      ? partes(izquierda)
      : [...partes(izquierda), ...Array(8 - partes(izquierda).length - partes(derecha).length).fill("0"), ...partes(derecha)];
  return grupos.map((g) => parseInt(g, 16).toString(16));
}

// Todos los límites por IP usan la IP REAL (ipCliente: la de Cloudflare si
// el pedido llegó por el túnel, la de la conexión si llegó directo).
const porIp = (prefijo) => (req) => `${prefijo}:ip:${claveDeIp(ipCliente(req))}`;

/**
 * 429 con el mismo sobre que el resto del backend ({ ok: false, error })
 * — el frontend muestra `message` tal cual — y Retry-After en segundos.
 * Cada bloqueo queda además en el log como AUDITORIA.
 */
function limiteExcedido(nombre, mensaje) {
  return (req, res) => {
    const reinicio = req.rateLimit?.resetTime?.getTime?.() ?? Date.now() + 15 * MINUTO;
    const segundos = Math.max(1, Math.ceil((reinicio - Date.now()) / 1000));
    const minutos = Math.max(1, Math.ceil(segundos / 60));
    res.set("Retry-After", String(segundos));
    registrarEventoAuditoria({ evento: "limite_de_intentos", limite: nombre, ip: ipCliente(req), usuarioId: req.usuario?.id ?? null, ruta: req.originalUrl.split("?")[0] });
    res.status(429).json({
      ok: false,
      error: { code: "DEMASIADOS_INTENTOS", message: `${mensaje} Vuelve a intentarlo en ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.` },
    });
  };
}

function limite({ nombre, ventanaMs, max, clave, mensaje, soloFallidos = false }) {
  return rateLimit({
    windowMs: ventanaMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: soloFallidos,
    keyGenerator: clave,
    handler: limiteExcedido(nombre, mensaje),
  });
}

// ---- Inicio de sesión ----

// Por IP: 20 contraseñas incorrectas cada 15 min. Los inicios correctos no
// cuentan (antes sí: en una oficina detrás del mismo router, 10 entradas
// correctas bloqueaban a todos).
export const limiteLogin = limite({
  nombre: "login_ip",
  ventanaMs: 15 * MINUTO,
  max: 20,
  soloFallidos: true,
  clave: porIp("login"),
  mensaje: "Demasiados intentos de inicio de sesión desde tu conexión.",
});

// Por CUENTA: 10 contraseñas incorrectas en 15 min bloquean ese usuario
// aunque el atacante cambie de IP. Los intentos correctos no cuentan.
export const limiteLoginPorUsuario = limite({
  nombre: "login_usuario",
  ventanaMs: 15 * MINUTO,
  max: 10,
  soloFallidos: true,
  clave: (req) => "login:usuario:" + String(req.body?.usuario ?? "").trim().toLowerCase(),
  mensaje: "Demasiados intentos fallidos para este usuario. Si no recuerdas tu contraseña, restablécela.",
});

// ---- Código MFA ----

// Por IP: 10 cada 15 min (correctos incluidos). El código cambia cada 30 s:
// alcanza aunque el reloj del celular esté desfasado.
export const limiteMfa = limite({
  nombre: "mfa_ip",
  ventanaMs: 15 * MINUTO,
  max: 10,
  clave: porIp("mfa"),
  mensaje: "Demasiados intentos de verificación.",
});

// Por CUENTA (el usuario del mfaToken, con firma válida aunque haya
// vencido): 5 códigos incorrectos en 15 min. Pedir un mfaToken nuevo
// (volver a poner la contraseña) no reinicia el contador. Antes no había:
// con la contraseña y muchas IP se podían probar códigos sin fin.
export const limiteMfaPorCuenta = limite({
  nombre: "mfa_cuenta",
  ventanaMs: 15 * MINUTO,
  max: 5,
  soloFallidos: true,
  clave: (req) => {
    const usuarioId = usuarioDeMfaPendingTokenAunqueVencido(req.body?.mfaToken);
    // Token inventado o de otro sistema: falla igual; cuenta por IP.
    return usuarioId ? `mfa:cuenta:${usuarioId}` : `mfa:token-invalido:${claveDeIp(ipCliente(req))}`;
  },
  mensaje: "Demasiados códigos incorrectos para esta cuenta.",
});

// Paso de configurar MFA (QR): 10 cada 15 min por IP.
export const limiteMfaSetup = limite({
  nombre: "mfa_setup_ip",
  ventanaMs: 15 * MINUTO,
  max: 10,
  clave: porIp("mfa-setup"),
  mensaje: "Demasiados intentos de configuración.",
});

// ---- Recuperar y cambiar la contraseña ----

// "Olvidé mi contraseña" manda un correo real: 3 por hora por IP…
export const limiteRecuperarPassword = limite({
  nombre: "recuperar_ip",
  ventanaMs: 60 * MINUTO,
  max: 3,
  clave: porIp("recuperar"),
  mensaje: "Ya solicitaste varios enlaces de recuperación.",
});

// …y 3 por hora por correo (aunque cambie la IP). Cuenta igual exista o no
// el correo, y la respuesta es la misma: no revela quién está registrado.
export const limiteRecuperarPorCorreo = limite({
  nombre: "recuperar_correo",
  ventanaMs: 60 * MINUTO,
  max: 3,
  clave: (req) => "recuperar:correo:" + String(req.body?.correo ?? "").trim().toLowerCase(),
  mensaje: "Ya solicitaste varios enlaces de recuperación.",
});

// Nueva contraseña con el enlace del correo: su propio contador (antes
// compartía el de MFA y unos códigos mal puestos lo bloqueaban).
export const limiteResetPassword = limite({
  nombre: "reset_ip",
  ventanaMs: 15 * MINUTO,
  max: 10,
  clave: porIp("reset"),
  mensaje: "Demasiados intentos de restablecer la contraseña.",
});

// Cambiar la contraseña con sesión: 5 contraseñas actuales incorrectas
// cada 15 min por usuario. Con una sesión robada ya no se puede adivinar
// la actual para quedarse con la cuenta.
export const limiteCambiarPassword = limite({
  nombre: "cambiar_password_usuario",
  ventanaMs: 15 * MINUTO,
  max: 5,
  soloFallidos: true,
  clave: (req) => "cambiar-password:usuario:" + req.usuario.id,
  mensaje: "Demasiados intentos con la contraseña actual incorrecta.",
});

// ---- Sesión ----

// Renovar la sesión: 60 cada 15 min por IP. Lo normal es una por pestaña
// cada 15 min (cuando vence el acceso); 60 cubre una oficina entera.
export const limiteRefresh = limite({
  nombre: "refresh_ip",
  ventanaMs: 15 * MINUTO,
  max: 60,
  clave: porIp("refresh"),
  mensaje: "Demasiadas renovaciones de sesión seguidas.",
});

// ---- Subidas ----

// 60 cada 15 minutos por usuario — de sobra para el uso normal, pero corta
// a quien intente llenar el disco.
export const limiteSubidas = limite({
  nombre: "subidas",
  ventanaMs: 15 * MINUTO,
  max: 60,
  clave: (req) => (req.usuario ? "subidas:usuario:" + req.usuario.id : porIp("subidas")(req)),
  mensaje: "Subiste demasiados archivos seguidos.",
});
