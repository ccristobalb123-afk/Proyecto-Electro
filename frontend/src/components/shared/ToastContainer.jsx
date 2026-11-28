import { useEffect, useState } from "react";
import { IconCheckCircle, IconAlertCircle, IconInfo, IconClose } from "../icons/Icons";
import { duracionSalida } from "../../hooks/useSalidaAnimada";
import "./ToastContainer.css";

/* Estilos con Tailwind (ver docs/tailwind.md). "toast" y "toast--{tipo}"
   son ganchos: ToastContainer.css (con un modal abierto) y motion.css
   (ya no: la animación lee --mov-*); toast__cerrar, de responsive.css
   (alto táctil de 44px). Entran deslizándose 10 px (--mov-desliza) y salen
   por donde entraron, más rápido; los @keyframes (deslizar-…) están en
   motion.css y con movimiento reducido quedan en un fundido.
   Celular (max-md:, ≤640px): arriba, justo debajo del topbar. Abajo
   tapaban la barra de "Guardar" de los modales (un toque en "Guardar"
   durante esos 5 s caía en el aviso); encima del topbar tapaban el botón "+". */
const CONTENEDOR = `fixed bottom-[max(24px,env(safe-area-inset-bottom))] left-1/2 z-(--z-toast) box-border flex w-full max-w-[440px]
  [transform:translateX(-50%)] flex-col-reverse items-center gap-2 px-4 py-0 pointer-events-none
  max-md:top-[calc(var(--topbar-height)+env(safe-area-inset-top)+8px)] max-md:bottom-auto max-md:flex-col`;
const TOAST = `toast flex w-full items-center gap-3 rounded-lg border border-ink-border [background:var(--ink)] px-3.5 py-2.5
  [box-shadow:var(--sombra-2)] pointer-events-auto [will-change:transform,opacity]
  animate-[deslizar-entrada_var(--duracion-3)_var(--curva-salida)_both] max-md:[animation-name:deslizar-entrada-arriba]`;
// Saliendo: ya no recibe toques; [&&]: le gana a la animación de entrada.
const TOAST_SALIDA = `toast--saliendo [&&]:pointer-events-none
  [&&]:animate-[deslizar-salida_var(--duracion-salida)_var(--curva-acelera)_both] max-md:[&&]:[animation-name:deslizar-salida-arriba]`;
const DESHACER = `cursor-pointer rounded-sm [background:none] px-1.5 py-1 font-body text-[13.5px] font-semibold text-volt [border:none]
  [transition:opacity_0.15s_ease] hover:opacity-80`;
const CERRAR = `toast__cerrar flex cursor-pointer items-center justify-center rounded-sm [background:none] p-1 text-on-ink-muted
  [border:none] [transition:background-color_0.12s_ease,color_0.12s_ease] hover:[background:rgba(255,255,255,0.06)] hover:text-on-ink`;

// Los avisos que se acaban de quitar siguen 120 ms (--duracion-salida) en
// el lugar que ocupaban, con la animación de salida.
function useAvisosSaliendo(toasts) {
  const [anteriores, setAnteriores] = useState(toasts);
  const [saliendo, setSaliendo] = useState([]);
  if (anteriores !== toasts) {
    const quitados = anteriores
      .map((t, indice) => ({ ...t, indice }))
      .filter((t) => !toasts.some((n) => n.id === t.id));
    setAnteriores(toasts);
    if (quitados.length) setSaliendo((s) => [...s.filter((x) => !quitados.some((q) => q.id === x.id)), ...quitados]);
  }
  useEffect(() => {
    if (!saliendo.length) return undefined;
    const t = setTimeout(() => setSaliendo([]), duracionSalida());
    return () => clearTimeout(t);
  }, [saliendo]);
  const lista = toasts.map((t) => ({ ...t, saliendo: false }));
  for (const t of saliendo) lista.splice(Math.min(t.indice, lista.length), 0, { ...t, saliendo: true });
  return lista;
}

export default function ToastContainer({ toasts, onCerrar }) {
  const lista = useAvisosSaliendo(toasts);
  // El contenedor se monta siempre (vacío mide 0 de alto y no captura clics).
  // La urgencia la declara cada toast: los errores interrumpen (role="alert",
  // asertivo) y el resto se anuncia sin interrumpir (role="status", cortés).
  // Así un error no espera a que el lector termine de hablar.
  return (
    // aria-live en el contenedor (que existe siempre): algunos lectores
    // de pantalla no anuncian una región role="status" recién insertada,
    // pero sí lo que aparece dentro de una región live que ya estaba.
    <div className={CONTENEDOR} aria-live="polite" aria-relevant="additions">
      {lista.map((t) => (
        <div
          key={t.id}
          className={`${TOAST} toast--${t.tipo || "info"} ${t.saliendo ? TOAST_SALIDA : ""}`}
          role={t.saliendo ? undefined : t.tipo === "error" ? "alert" : "status"}
          aria-atomic="true"
          aria-hidden={t.saliendo || undefined}
          inert={t.saliendo || undefined}
        >
          <div className="flex shrink-0">
            {t.tipo === "success" && <IconCheckCircle width={18} height={18} className="text-success" />}
            {t.tipo === "error" && <IconAlertCircle width={18} height={18} className="text-danger" />}
            {(t.tipo === "info" || !t.tipo) && <IconInfo width={18} height={18} className="text-volt" />}
          </div>

          <span className="flex-1 text-[13.5px] leading-[1.4] font-medium text-on-ink">{t.mensaje}</span>

          <div className="flex shrink-0 items-center gap-3">
            {t.accionTexto && (
              <button
                className={DESHACER}
                onClick={() => {
                  t.onAccion?.();
                  onCerrar(t.id);
                }}
              >
                {t.accionTexto}
              </button>
            )}
            <button className={CERRAR} onClick={() => onCerrar(t.id)} aria-label="Cerrar">
              <IconClose width={14} height={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
