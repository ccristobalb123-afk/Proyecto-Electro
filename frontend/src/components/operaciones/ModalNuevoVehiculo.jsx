import { BotonCarga } from "../shared/Carga";
import { Modal, ModalActions, CompanyChoice } from "../shared/Modal";
import { TIPOS_UNIDAD, documentosAlCambiarTipo } from "../../services/vehiculosService";
import CamposDocumentosVehiculo from "./CamposDocumentosVehiculo";
import { CAMPO, ERROR_CAMPO, FILA } from "../shared/clasesModal";

export default function ModalNuevoVehiculo({ open, onClose, fVehiculo, setFVehiculo, onSubmit, error, erroresDocumentos, guardando, textoGuardando }) {
  function cambiarTipoUnidad(tipoUnidad) {
    // Brazo Hidráulico y Canastilla son solo de grúas: se marcan al elegir
    // Grúa (se pueden desmarcar) y se desmarcan al elegir otro tipo.
    setFVehiculo({ ...fVehiculo, tipoUnidad, documentos: documentosAlCambiarTipo(fVehiculo.documentos, tipoUnidad) });
  }

  return (
    <Modal open={open} ocupado={guardando} wide title="Nuevo vehículo" subtitle="Completa los datos del vehículo." onClose={onClose}>
      <form onSubmit={onSubmit}>
        <div className={FILA}>
          <div className={CAMPO}>
            <label>
              Placa
              <input autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={fVehiculo.placa} onChange={(e) => setFVehiculo({ ...fVehiculo, placa: e.target.value })} placeholder="Ej. A7P-925" />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Tipo de unidad
              <select value={fVehiculo.tipoUnidad} onChange={(e) => cambiarTipoUnidad(e.target.value)}>
                {TIPOS_UNIDAD.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <fieldset className={CAMPO}>
          <legend>Empresa dueña</legend>
          <CompanyChoice name="empresaVehiculo" value={fVehiculo.empresa} onChange={(v) => setFVehiculo({ ...fVehiculo, empresa: v })} />
        </fieldset>

        <div className={CAMPO}>
          <label>
            Cuadrilla / Proyecto
            <input value={fVehiculo.cuadrilla} onChange={(e) => setFVehiculo({ ...fVehiculo, cuadrilla: e.target.value })} placeholder="Ej. Cuadrilla Yerson H." />
          </label>
        </div>

        <CamposDocumentosVehiculo
          documentos={fVehiculo.documentos}
          onChange={(documentos) => setFVehiculo({ ...fVehiculo, documentos })}
          tipoUnidad={fVehiculo.tipoUnidad}
          errores={erroresDocumentos}
        />

        {error && <p className={ERROR_CAMPO} role="alert">{error}</p>}

        <ModalActions onCancel={onClose}>
          <BotonCarga type="submit" cargando={guardando} textoCargando={textoGuardando}>
            Guardar vehículo
          </BotonCarga>
        </ModalActions>
      </form>
    </Modal>
  );
}
