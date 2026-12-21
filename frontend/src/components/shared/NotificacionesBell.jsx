import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconBell,
  IconClose,
  IconContrato,
  IconWrench,
  IconTruck,
  IconClipboardCheck,
  IconInvoice,
  IconCasco,
} from "../icons/Icons";
import EtiquetaUrgencia from "./EtiquetaUrgencia";
import { useAlertas, useAlPedirPanelAlertas } from "../../hooks/useAlertas";
import { detalleAviso } from "../../utils/avisos";
import { usePushNotifications } from "../../hooks/usePushNotifications";
import { useSalidaAnimada } from "../../hooks/useSalidaAnimada";

/* Estilos con Tailwind (ver docs/tailwind.md). Las clases notificaciones-bell__*
   que quedan son ganchos de reglas sin capa de otros archivos: __boton,
   __cerrar y __push-toggle (alto táctil de 44px, responsive.css) y __panel
   (ya sin regla en motion.css). El panel baja desde la campana y crece
   desde el 96 %, y al cerrarse sube y se desvanece (120 ms); los @keyframes
   (surgir-abajo, desvanecer-arriba) están en motion.css y con movimiento
   reducido quedan en un fundido.
   Teclado: Escape cierra el panel y devuelve el foco a la campana (o a lo
   que lo abrió). La tarjeta «Alertas pendientes» del Dashboard lo abre con
   abrirPanelAlertas() (hooks/useAlertas.js) y el foco pasa al panel. */
const BOTON = `notificaciones-bell__boton relative flex size-9 cursor-pointer items-center justify-center rounded-[50%] border border-border
  [background:var(--paper)] text-muted
  [transition:background-color_var(--duracion-1)_var(--curva-estandar),border-color_var(--duracion-1)_var(--curva-estandar),color_var(--duracion-1)_var(--curva-estandar),scale_var(--duracion-pulsado)_var(--curva-salida)]
  hover:border-accion hover:[background:var(--accion-tint)] hover:text-accion-dark active:scale-(--mov-pulsado)`;
const BADGE = `absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-[999px] border-2 border-card
  [background:var(--danger)] px-1 py-0 text-xs font-bold text-on-accent`;
const PANEL = `notificaciones-bell__panel absolute top-[46px] right-0 z-(--z-bell-panel) w-[320px] max-w-[88vw] origin-top-right
  overflow-hidden rounded-lg border border-border [background:var(--card)] [box-shadow:var(--sombra-2)]
  animate-[surgir-abajo_var(--duracion-3)_var(--curva-salida)_both]`;
const PANEL_SALIDA = "pointer-events-none [&&]:animate-[desvanecer-arriba_var(--duracion-salida)_var(--curva-acelera)_both]";
const HEADER = `flex items-center justify-between border-b border-b-border px-4 py-3 font-display text-[15px] font-bold text-text`;
const CERRAR = `notificaciones-bell__cerrar flex cursor-pointer rounded-sm [background:none] p-1 text-muted [border:none]
  hover:[background:var(--paper)] hover:text-text`;
// Bordes por lado (no "border: none" + "border-bottom"): así no hay dos
// clases que toquen la misma propiedad.
const SOLO_LINEA_ABAJO = "[border-top:none] [border-right:none] [border-bottom:1px_solid_var(--border)] [border-left:none]";
const PUSH = `notificaciones-bell__push-toggle block w-full [background:var(--accion-tint)] px-4 py-2.5 text-left text-[12.5px]
  font-semibold text-accion ${SOLO_LINEA_ABAJO} disabled:opacity-60`;
const ITEM = `flex w-full cursor-pointer gap-3 [background:transparent] px-4 py-3 text-left [color:inherit] [font:inherit]
  ${SOLO_LINEA_ABAJO} [transition:background-color_var(--duracion-1)_var(--curva-estandar)] last:[border-bottom:none] hover:[background:var(--paper)]`;
const ICONO_POR_SEVERIDAD = { vencido: "text-danger-dark", hoy: "text-danger-dark", porvencer: "text-volt-dark" };

function iconoDe(tipo) {
  if (tipo === "equipo") return IconWrench;
  if (tipo === "vehiculo") return IconTruck;
  if (tipo === "contrato") return IconContrato;
  if (tipo === "factura" || tipo === "facturaPagar") return IconInvoice;
  if (tipo === "epp") return IconCasco;
  return IconClipboardCheck;
}

export default function NotificacionesBell() {
  const [abierto, setAbierto] = useState(false);
  // Compartidos con el Dashboard (una sola petición al abrirlo).
  const { data: notificaciones } = useAlertas();
  const push = usePushNotifications();
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const botonRef = useRef(null);
  const panelRef = useRef(null);
  // Abierto desde otro lado (el Dashboard): a dónde vuelve el foco al cerrar
  // y si hay que pasarle el foco al panel cuando se monte.
  const volverA = useRef(null);
  const enfocarPanel = useRef(false);
  const idPanel = useId();
  const { montado, saliendo } = useSalidaAnimada(abierto);

  useEffect(() => {
    function handleClickFuera(e) {
      if (!wrapRef.current?.contains(e.target)) setAbierto(false);
    }
    document.addEventListener("mousedown", handleClickFuera);
    return () => document.removeEventListener("mousedown", handleClickFuera);
  }, []);

  useAlPedirPanelAlertas(() => {
    volverA.current = document.activeElement;
    enfocarPanel.current = true;
    setAbierto(true);
  });

  // Recién montado tras abrirlo desde afuera: foco en el primer aviso (o en
  // lo primero que se pueda enfocar del panel).
  useEffect(() => {
    if (!montado || saliendo || !enfocarPanel.current) return;
    enfocarPanel.current = false;
    const panel = panelRef.current;
    (panel?.querySelector("[data-aviso]") || panel?.querySelector("button"))?.focus({ preventScroll: true });
  }, [montado, saliendo]);

  function cerrar() {
    setAbierto(false);
    const destino = volverA.current?.isConnected ? volverA.current : botonRef.current;
    volverA.current = null;
    destino?.focus({ preventScroll: true });
  }

  // Escape (con el foco donde sea): cierra y devuelve el foco.
  useEffect(() => {
    if (!abierto) return undefined;
    function alPulsar(e) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      cerrar();
    }
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  });

  function alternar() {
    volverA.current = null;
    setAbierto((v) => !v);
  }

  function irA(n) {
    setAbierto(false);
    // Lleva al registro: ej. /operaciones?tab=vehiculos&q=ABC-123
    navigate(n.url || "/dashboard");
  }

  return (
    <div className="relative" ref={wrapRef}>
      <button
        ref={botonRef}
        type="button"
        className={BOTON}
        onClick={alternar}
        aria-label={notificaciones.length > 0 ? `Notificaciones: ${notificaciones.length} vencimientos por atender` : "Notificaciones"}
        aria-expanded={abierto}
        aria-controls={montado ? idPanel : undefined}
      >
        <IconBell width={19} height={19} />
        {notificaciones.length > 0 && (
          <span className={BADGE} aria-hidden="true">{notificaciones.length > 99 ? "99+" : notificaciones.length}</span>
        )}
      </button>

      {montado && (
        <div
          ref={panelRef}
          id={idPanel}
          role="region"
          aria-label="Notificaciones"
          className={`${PANEL} ${saliendo ? PANEL_SALIDA : ""}`}
          inert={saliendo || undefined}
        >
          <div className={HEADER}>
            <span>Notificaciones</span>
            <button className={CERRAR} type="button" onClick={cerrar} aria-label="Cerrar">
              <IconClose width={15} height={15} />
            </button>
          </div>

          {push.soportado && push.permiso !== "denied" && (
            <button
              className={PUSH}
              type="button"
              onClick={() => (push.suscrito ? push.desactivar() : push.activar())}
              disabled={push.activando}
            >
              {push.activando
                ? "Activando..."
                : push.suscrito
                  ? "Desactivar notificaciones en este dispositivo"
                  : "Activar notificaciones en este dispositivo"}
            </button>
          )}
          {push.permiso === "denied" && (
            <p className="m-0 border-b border-b-border px-4 py-2.5 text-[12px] text-muted">
              Bloqueaste las notificaciones para este sitio — actívalas desde la configuración del navegador si quieres recibirlas.
            </p>
          )}

          {notificaciones.length === 0 ? (
            <p className="m-0 px-4 py-8 text-center text-[13px] text-muted">Sin documentos por vencer.</p>
          ) : (
            <div className="flex max-h-[min(60vh,420px)] flex-col overflow-y-auto overscroll-contain">
              {notificaciones.map((n) => {
                const Icono = iconoDe(n.tipo);
                return (
                  <button
                    key={n.id}
                    type="button"
                    data-aviso
                    className={ITEM}
                    onClick={() => irA(n)}
                  >
                    <div className={`mt-px shrink-0 ${ICONO_POR_SEVERIDAD[n.severidad] || "text-muted"}`}>
                      <Icono width={15} height={15} />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      {/* Si al título le quedarían menos de ~8em al lado de la
                          etiqueta (celular), la etiqueta pasa a la línea de abajo. */}
                      <p className="m-0 mb-[3px] flex flex-wrap items-start justify-between gap-2 text-[13px] leading-[1.3] font-semibold text-text">
                        <span className="min-w-0 [flex:1_1_8em] [overflow-wrap:anywhere]">{n.titulo}</span>
                        <EtiquetaUrgencia aviso={n} />
                      </p>
                      {/* El texto del push sin el plazo: la urgencia la lleva la
                          etiqueta; acá queda la fecha (utils/avisos.js). */}
                      <p className="m-0 text-[12px] leading-[1.4] text-muted [overflow-wrap:anywhere]">{detalleAviso(n)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
