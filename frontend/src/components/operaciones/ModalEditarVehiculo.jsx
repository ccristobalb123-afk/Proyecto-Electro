import { BotonCarga } from "../shared/Carga";
import { Modal, ModalActions } from "../shared/Modal";
import CamposDocumentosVehiculo from "./CamposDocumentosVehiculo";
import { TIPOS_UNIDAD, documentosAlCambiarTipo } from "../../services/vehiculosService";
import { AYUDA, CAMPO, ERROR_CAMPO, FILA } from "../shared/clasesModal";

export default function ModalEditarVehiculo({ open, onClose, fVehiculo, setFVehiculo, onSubmit, error, erroresDocumentos, tipoOriginal, guardando, textoGuardando }) {
  function cambiarTipoUnidad(tipoUnidad) {
    setFVehiculo({ ...fVehiculo, tipoUnidad, documentos: documentosAlCambiarTipo(fVehiculo.documentos, tipoUnidad, tipoOriginal) });
  }
  const cambiaTipo = !!tipoOriginal && fVehiculo.tipoUnidad !== tipoOriginal;

  return (
    <Modal open={open} ocupado={guardando} wide title="Editar vehículo" subtitle={fVehiculo.placa} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <div className={FILA}>
          <div className={CAMPO}>
            <label>
              Placa
              <input required autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={fVehiculo.placa} onChange={(e) => setFVehiculo({ ...fVehiculo, placa: e.target.value })} />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Tipo de unidad
              <select value={fVehiculo.tipoUnidad} onChange={(e) => cambiarTipoUnidad(e.target.value)} aria-describedby={cambiaTipo ? "ayuda-cambio-tipo" : undefined}>
                {TIPOS_UNIDAD.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            {cambiaTipo && <p id="ayuda-cambio-tipo" className={AYUDA}>Antes: {tipoOriginal}. Al guardar verás qué pasa con sus documentos.</p>}
          </div>
        </div>
        <div className={CAMPO}>
          <label>
            Cuadrilla (opcional)
            <input value={fVehiculo.cuadrilla} onChange={(e) => setFVehiculo({ ...fVehiculo, cuadrilla: e.target.value })} placeholder="Ej. Cuadrilla 3" />
          </label>
        </div>
        {fVehiculo.documentos && (
          <CamposDocumentosVehiculo
            documentos={fVehiculo.documentos}
            onChange={(documentos) => setFVehiculo({ ...fVehiculo, documentos })}
            tipoUnidad={fVehiculo.tipoUnidad}
            errores={erroresDocumentos}
          />
        )}
        {error && <p className={ERROR_CAMPO} role="alert">{error}</p>}
        <ModalActions onCancel={onClose}>
          <BotonCarga type="submit" cargando={guardando} textoCargando={textoGuardando}>
            Guardar cambios
          </BotonCarga>
        </ModalActions>
      </form>
    </Modal>
  );
}
