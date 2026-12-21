import { useState } from "react";
import { Modal, ModalActions, CompanyChoice } from "../shared/Modal";
import { BotonCarga } from "../shared/Carga";
import { IconDownload } from "../icons/Icons";
import { AYUDA, CAMPO, ERROR_CAMPO, OPCION, OPCION_ELEGIDA, OPCION_NORMAL, OPCION_RADIO, OPCIONES } from "../shared/clasesModal";
import { empresaPorDefecto, slugsPermitidos } from "../../utils/empresas";
import { MOTIVOS_EPP } from "../../hooks/useEppManager";
import * as C from "./clasesEpp";

const fecha = (d) => d.split("-").reverse().join("/");

/**
 * Descargar el kardex en el formato oficial (PP-SST-F-045): una hoja por
 * EPP (36 filas por hoja; si hay más, sigue en otra). La cabecera es la de
 * la empresa elegida, por eso se descarga de a una empresa.
 * dato: { titulo, tipos?: number[], personal?: { id, nombre, empresas } }
 */
export default function ModalKardex({ open, dato, tipos, filtros, onClose, onDescargar }) {
  const personal = dato?.personal ?? null;
  const opcionesEmpresa = personal ? personal.empresas : slugsPermitidos();
  const [empresa, setEmpresa] = useState(() =>
    opcionesEmpresa.includes(filtros.empresa) ? filtros.empresa : opcionesEmpresa.length === 1 ? opcionesEmpresa[0] : personal ? "" : empresaPorDefecto()
  );
  const [todos, setTodos] = useState(!dato?.tipos?.length);
  const [elegidos, setElegidos] = useState(() => new Set(dato?.tipos ?? []));
  const [error, setError] = useState("");
  const [descargando, setDescargando] = useState(false);

  const alternar = (id) =>
    setElegidos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const filtrosPuestos = [
    filtros.desde && `desde ${fecha(filtros.desde)}`,
    filtros.hasta && `hasta ${fecha(filtros.hasta)}`,
    filtros.motivo && `motivo ${MOTIVOS_EPP[filtros.motivo].texto.toLowerCase()}`,
  ].filter(Boolean);

  async function enviar(ev) {
    ev.preventDefault();
    setError("");
    if (!empresa) return setError("Elige la empresa del kardex.");
    if (!personal && !todos && elegidos.size === 0) return setError("Elige al menos un EPP.");
    setDescargando(true);
    try {
      await onDescargar({
        empresa,
        personal: personal?.id,
        tipos: personal || todos ? undefined : [...elegidos],
        motivo: filtros.motivo,
        desde: filtros.desde,
        hasta: filtros.hasta,
      });
      onClose();
    } catch (err) {
      setError(err.message || "No se pudo generar el kardex.");
    } finally {
      setDescargando(false);
    }
  }

  return (
    <Modal open={open} ocupado={descargando} title={dato?.titulo ?? "Descargar kardex"} subtitle="Excel con el formato oficial: una hoja por EPP." onClose={onClose}>
      <form onSubmit={enviar} noValidate>
        <fieldset className={CAMPO}>
          <legend>Empresa</legend>
          <CompanyChoice name="empresaKardex" value={empresa} onChange={setEmpresa} opciones={opcionesEmpresa} />
        </fieldset>

        {personal ? (
          <p className={AYUDA}>Todas las entregas de {personal.nombre} en esa empresa, una hoja por EPP.</p>
        ) : (
          <fieldset className={CAMPO}>
            <legend>EPP</legend>
            <div className={OPCIONES}>
              <label className={`${OPCION} ${todos ? OPCION_ELEGIDA : OPCION_NORMAL}`}>
                <input className={OPCION_RADIO} type="radio" name="alcanceKardex" checked={todos} onChange={() => setTodos(true)} />
                Todos los que tienen entregas
              </label>
              <label className={`${OPCION} ${!todos ? OPCION_ELEGIDA : OPCION_NORMAL}`}>
                <input className={OPCION_RADIO} type="radio" name="alcanceKardex" checked={!todos} onChange={() => setTodos(false)} />
                Elegir EPP
              </label>
            </div>
            {!todos && (
              <ul className={`${C.LISTA_CASILLAS} mt-2.5`} aria-label="EPP del kardex">
                {tipos.map((t) => (
                  <li key={t.id}>
                    <label className={C.CASILLA}>
                      <input className={C.CASILLA_INPUT} type="checkbox" checked={elegidos.has(t.id)} onChange={() => alternar(t.id)} />
                      {t.nombre}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {!todos && <p className={`${AYUDA} mt-1.5`}>Un EPP sin entregas sale con el formato vacío, para imprimirlo.</p>}
          </fieldset>
        )}

        {filtrosPuestos.length > 0 && <p className={AYUDA}>Se aplican los filtros puestos: {filtrosPuestos.join(", ")}.</p>}

        {error && (
          <p className={ERROR_CAMPO} role="alert">
            {error}
          </p>
        )}
        <ModalActions onCancel={onClose}>
          <BotonCarga type="submit" cargando={descargando} textoCargando="Generando…">
            <span className={C.BOTON_ICONO}>
              <IconDownload width={15} height={15} /> Descargar
            </span>
          </BotonCarga>
        </ModalActions>
      </form>
    </Modal>
  );
}
