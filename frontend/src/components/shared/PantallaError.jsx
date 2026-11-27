import { useEffect, useRef } from "react";
import { IconAlertCircle } from "../icons/Icons";
import { esErrorDeChunk } from "../../utils/erroresCliente";

/**
 * Lo que se ve cuando una pantalla falla al dibujarse (ver LimiteDeError).
 * - Error normal: «Algo salió mal…», con «Recargar» e «Ir al inicio».
 * - Falta un archivo de la app (publicación nueva con la pestaña abierta,
 *   y la recarga automática de main.jsx ya se intentó): «Hay una versión
 *   nueva…», con «Recargar». Ese botón recarga siempre: lo pulsa el
 *   usuario, así que no tiene el límite de 10 s de la recarga automática.
 * `completa`: a pantalla completa (sin menú: error global o archivo que
 * falta); si no, dentro del contenido de la página, con el menú al lado.
 * role="alert" y el foco va al título, para que el lector de pantalla lo
 * anuncie y el teclado empiece desde ahí.
 */
export default function PantallaError({ error, completa = false }) {
  const tituloRef = useRef(null);
  const versionNueva = esErrorDeChunk(error);
  // h2 dentro de la página (el título de la página ya es el h1 de la barra).
  const Titulo = completa ? "h1" : "h2";

  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center gap-3 px-4 py-12 text-center ${
        completa ? "min-h-screen supports-[height:100dvh]:min-h-dvh" : ""
      }`}
    >
      <div className="flex size-11.5 items-center justify-center rounded-[50%] bg-danger-tint text-danger-dark">
        <IconAlertCircle width={22} height={22} aria-hidden="true" />
      </div>
      <Titulo ref={tituloRef} tabIndex={-1} className="m-0 max-w-[420px] font-display text-lg font-semibold text-text outline-none">
        {versionNueva ? "Hay una versión nueva de la aplicación. Recarga la página." : "Algo salió mal al mostrar esta pantalla."}
      </Titulo>
      {!versionNueva && (
        <p className="m-0 max-w-[420px] text-base text-muted">
          Puedes recargar la página o volver al inicio. Si vuelve a pasar, avisa al administrador.
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <button className="btn-primary" type="button" onClick={() => window.location.reload()}>
          Recargar
        </button>
        {!versionNueva && (
          // Carga completa (no navegación interna): el estado de la app
          // puede haber quedado roto. "/" lleva al Dashboard o al login.
          <button className="btn-outline-sm" type="button" onClick={() => window.location.assign("/")}>
            Ir al inicio
          </button>
        )}
      </div>
    </div>
  );
}
