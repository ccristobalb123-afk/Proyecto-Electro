import { BotonCarga } from "../shared/Carga";
import { Modal, ModalActions } from "../shared/Modal";
import CamposEquipo from "./CamposEquipo";
import { CAMPO, ERROR_CAMPO, FILA, OBLIGATORIO } from "../shared/clasesModal";
import { AVISO_FALTAN } from "./clasesEquipos";

// Mismos campos por tipo que al registrar. Un equipo anterior al que le
// falte un dato obligatorio de su tipo lo muestra arriba y no se guarda
// hasta completarlo. Categoría antigua sin tipo (si existiera): se edita
// como antes, con su código y sus campos libres.
export default function ModalEditarEquipo({ open, onClose, equipo, fEquipo, setFEquipo, tipos, onSubmit, error, guardando, textoGuardando }) {
  const tipo = tipos.find((t) => t.nombre === fEquipo.categoria);
  // Su tipo actual (aunque esté desactivado) y los que admiten equipos nuevos.
  const opciones = tipos.filter((t) => (t.activo && !t.antigua) || t.nombre === equipo?.categoria);

  return (
    <Modal open={open} ocupado={guardando} title="Editar equipo" subtitle={equipo?.identificador} onClose={onClose}>
      <form onSubmit={onSubmit}>
        {equipo?.faltantes?.length > 0 && fEquipo.categoria === equipo.categoria && (
          <p className={AVISO_FALTAN} role="status">
            Completa los datos que faltan: {equipo.faltantes.join(", ")}.
          </p>
        )}

        <div className={CAMPO}>
          <label>
            <span>
              Tipo de equipo<span className={OBLIGATORIO} aria-hidden="true"> *</span>
            </span>
            <select required value={fEquipo.categoria} onChange={(e) => setFEquipo({ ...fEquipo, categoria: e.target.value })}>
              {opciones.map((t) => (
                <option key={t.nombre} value={t.nombre}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>

        {tipo && !tipo.antigua && (
          <CamposEquipo
            campos={tipo.campos}
            valores={fEquipo.valores}
            vigenciaMeses={tipo.vigenciaMeses}
            modoVencimiento="proponer"
            categoria={fEquipo.categoria}
            original={equipo ? { fechaInspeccion: equipo.ultInspeccionIso || "", categoria: equipo.categoria, manual: !!equipo.vencimientoManual } : null}
            onChange={(valores) => setFEquipo((f) => ({ ...f, valores }))}
          />
        )}

        {tipo?.antigua && (
          <div className={FILA}>
            <div className={CAMPO}>
              <label>
                Código
                <input
                  required
                  autoCapitalize="characters"
                  value={fEquipo.valores.codigo}
                  onChange={(e) => setFEquipo((f) => ({ ...f, valores: { ...f.valores, codigo: e.target.value.toUpperCase() } }))}
                />
              </label>
            </div>
            {(tipo.camposLibres || []).map((campo) => (
              <div className={CAMPO} key={campo.nombre}>
                <label>
                  {campo.nombre}
                  <input
                    placeholder={campo.placeholder}
                    value={fEquipo.camposValores[campo.nombre] || ""}
                    onChange={(e) => setFEquipo((f) => ({ ...f, camposValores: { ...f.camposValores, [campo.nombre]: e.target.value } }))}
                  />
                </label>
              </div>
            ))}
          </div>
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
