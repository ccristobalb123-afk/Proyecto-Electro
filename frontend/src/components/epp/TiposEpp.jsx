import { useState } from "react";
import { IconCasco, IconMoreVertical, IconTrash } from "../icons/Icons";
import MenuAcciones from "../shared/MenuAcciones";
import Esqueleto from "../shared/Esqueleto";
import EstadoVacio from "../shared/EstadoVacio";
import EstadoError from "../shared/EstadoError";
import { Modal, ModalActions } from "../shared/Modal";
import { BotonCarga } from "../shared/Carga";
import { AYUDA, CAMPO, ERROR_CAMPO } from "../shared/clasesModal";
import * as F from "../shared/clasesFicha";
import * as C from "./clasesEpp";
import { textoMeses } from "../../utils/vigenciaInspeccion";

/**
 * Catálogo de tipos de EPP (el mismo para todas las empresas). Un tipo con
 * entregas no se elimina: se desactiva (no se usa en entregas nuevas ni
 * avisa sus renovaciones).
 */
export function ListaTiposEpp({ cargando, error, onReintentar, tipos, onNuevo, onEditar, onCambiarActivo, onEliminar }) {
  if (cargando) return <Esqueleto forma="filas" cantidad={4} texto="Cargando tipos de EPP…" />;
  if (error) return <EstadoError error={error} onReintentar={onReintentar} />;
  if (tipos.length === 0) {
    return (
      <EstadoVacio
        icono={IconCasco}
        titulo="Todavía no hay tipos de EPP"
        descripcion="Agrega los EPP que entregas (casco, guantes, lentes…) con su vida útil para calcular la renovación."
        accionLabel="Nuevo EPP"
        onAccion={onNuevo}
      />
    );
  }
  return (
    <ul className={F.REGISTROS}>
      {tipos.map((t) => (
        <li key={t.id} className={F.REGISTRO_NORMAL}>
          <div className={F.REGISTRO_CABECERA}>
            <span className={C.TITULO_REGISTRO_TEXTO}>{t.nombre}</span>
            {!t.activo && <span className={C.INACTIVO}>Desactivado</span>}
          </div>
          <div className={C.PIE_REGISTRO}>
            <p className={F.REGISTRO_FECHAS}>
              <span>{t.vidaUtilMeses ? `Vida útil ${textoMeses(t.vidaUtilMeses)}` : "Sin vida útil fija"}</span>
              <span>{t.entregas === 1 ? "1 entrega" : `${t.entregas} entregas`}</span>
            </p>
            <span className="flex shrink-0 items-center gap-2">
              <button className="btn-outline-sm" type="button" onClick={() => onEditar(t)} aria-label={`Editar ${t.nombre}`}>
                Editar
              </button>
              <MenuAcciones
                claseBoton="icon-btn"
                etiqueta={`Más acciones: ${t.nombre}`}
                titulo="Más acciones"
                opciones={[
                  { texto: t.activo ? "Desactivar" : "Activar", onSelect: () => onCambiarActivo(t) },
                  { texto: "Eliminar", icono: IconTrash, peligro: true, onSelect: () => onEliminar(t) },
                ]}
              >
                <IconMoreVertical width={16} height={16} />
              </MenuAcciones>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Nuevo tipo de EPP o edición (nombre y vida útil). Se monta con cada apertura. */
export function ModalTipoEpp({ open, tipo, onClose, onGuardar }) {
  const [nombre, setNombre] = useState(tipo?.nombre ?? "");
  const [vida, setVida] = useState(tipo?.vidaUtilMeses ? String(tipo.vidaUtilMeses) : "");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function enviar(ev) {
    ev.preventDefault();
    setError("");
    const n = nombre.trim().replace(/\s+/g, " ");
    if (n.length < 2) return setError("Ingresa el nombre del EPP.");
    const meses = vida === "" ? null : Number(vida);
    if (meses !== null && (!Number.isInteger(meses) || meses < 1 || meses > 120)) return setError("La vida útil va de 1 a 120 meses (o déjala vacía).");
    setGuardando(true);
    try {
      await onGuardar({ nombre: n, vidaUtilMeses: meses }, tipo?.id);
      onClose();
    } catch (err) {
      setError(err.message || "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal open={open} ocupado={guardando} title={tipo ? `Editar ${tipo.nombre}` : "Nuevo EPP"} subtitle="El catálogo es el mismo para todas las empresas." onClose={onClose}>
      <form onSubmit={enviar} noValidate>
        <div className={CAMPO}>
          <label>
            Nombre
            <input type="text" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Casco de seguridad" />
          </label>
        </div>
        <div className={CAMPO}>
          <label>
            Vida útil (meses)
            <input type="number" inputMode="numeric" min={1} max={120} step={1} value={vida} onChange={(e) => setVida(e.target.value)} placeholder="Opcional" />
          </label>
        </div>
        <p className={AYUDA}>
          La fecha de renovación se propone como fecha de entrega + estos meses. Déjala vacía si no tiene vida útil fija.
          {tipo && " Cambiarla no modifica las entregas ya registradas."}
        </p>
        {error && (
          <p className={ERROR_CAMPO} role="alert">
            {error}
          </p>
        )}
        <ModalActions onCancel={onClose}>
          <BotonCarga type="submit" cargando={guardando}>
            {tipo ? "Guardar cambios" : "Agregar EPP"}
          </BotonCarga>
        </ModalActions>
      </form>
    </Modal>
  );
}
