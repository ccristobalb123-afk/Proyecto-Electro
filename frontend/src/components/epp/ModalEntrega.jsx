import { useState } from "react";
import { Modal, ModalActions, CompanyChoice } from "../shared/Modal";
import { BotonCarga } from "../shared/Carga";
import SelectorPersonal from "../rrhh/SelectorPersonal";
import { AYUDA, CAMPO, ERROR_CAMPO, FILA, NOTA_OBLIGATORIOS, TITULO_CAMPO } from "../shared/clasesModal";
import { sumarMeses, textoDia, textoMeses } from "../../utils/vigenciaInspeccion";
import { empresaPorDefecto, nombreEmpresa } from "../../utils/empresas";
import { hoyEnPeru } from "../operaciones/camposEquipo";
import { MOTIVOS_EPP } from "../../hooks/useEppManager";
import * as C from "./clasesEpp";

const COMENTARIO_MAX = 200;

// Formulario inicial: una entrega a editar, o una nueva (con el tipo o el
// trabajador ya elegidos si se abrió desde su ficha).
function formInicial({ entrega, personalId, tipoEppId }, personal, tipos, empresaFiltro) {
  if (entrega) {
    // Si la vida útil del tipo cambió después, la fecha guardada se respeta
    // (se trata como corregida) en vez de recalcularse en silencio.
    const vida = tipos.find((t) => t.id === entrega.tipoEppId)?.vidaUtilMeses;
    const calculada = vida ? sumarMeses(entrega.fechaEntrega, vida) : null;
    return {
      empresa: entrega.empresa,
      modo: "lista",
      dni: entrega.dni,
      nombre: entrega.trabajador,
      tipoEppId: String(entrega.tipoEppId),
      cantidad: String(entrega.cantidad),
      motivo: entrega.motivo,
      fechaEntrega: entrega.fechaEntrega,
      fechaRenovacion: entrega.fechaRenovacion ?? "",
      noRenueva: !entrega.fechaRenovacion,
      manual: entrega.renovacionManual || (Boolean(entrega.fechaRenovacion) && entrega.fechaRenovacion !== calculada),
      comentario: entrega.comentario ?? "",
    };
  }
  const persona = personalId ? personal.find((p) => p.id === personalId) : null;
  const empresa = persona?.empresas.includes(empresaFiltro) ? empresaFiltro : persona?.empresas[0] || empresaFiltro || empresaPorDefecto();
  return {
    empresa,
    modo: "lista",
    dni: persona?.dni ?? "",
    nombre: persona?.nombre ?? "",
    tipoEppId: tipoEppId ? String(tipoEppId) : "",
    cantidad: "1",
    motivo: "DOTACION",
    fechaEntrega: hoyEnPeru(),
    fechaRenovacion: "",
    noRenueva: false,
    manual: false,
    comentario: "",
  };
}

/**
 * Nueva entrega o edición. Trabajador: se elige de la lista (personal con
 * contrato o ya registrado en EPP) o se registra en el momento con DNI y
 * nombre (queda vinculado a la empresa, sin contrato). La renovación se
 * calcula con la vida útil del EPP y se puede corregir o quitar.
 */
export default function ModalEntrega({ open, dato, tipos, personal, empresaFiltro, onClose, onGuardar }) {
  // Se monta de nuevo con cada apertura (key en la página): el estado inicial es el de esta entrega.
  const [f, setF] = useState(() => formInicial(dato || {}, personal, tipos, empresaFiltro));
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const editando = Boolean(dato?.entrega);
  const set = (cambios) => setF((x) => ({ ...x, ...cambios }));

  const tipo = tipos.find((t) => String(t.id) === f.tipoEppId);
  const tiposElegibles = tipos.filter((t) => t.activo || (editando && t.id === dato.entrega.tipoEppId));
  const calculada = tipo?.vidaUtilMeses && f.fechaEntrega ? sumarMeses(f.fechaEntrega, tipo.vidaUtilMeses) : "";
  // Calculada mientras no se corrija a mano: sigue a la fecha de entrega y al tipo.
  const renovacion = f.noRenueva ? "" : f.manual ? f.fechaRenovacion : calculada;
  const elegido = personal.find((p) => p.dni === f.dni);
  const registrado = f.modo === "nuevo" && f.dni.length === 8 ? personal.find((p) => p.dni === f.dni) : null;

  async function enviar(ev) {
    ev.preventDefault();
    setError("");
    if (!f.empresa) return setError("Elige la empresa.");
    if (!/^\d{8}$/.test(f.dni)) return setError(f.modo === "nuevo" ? "El DNI debe tener 8 dígitos." : "Elige al trabajador.");
    if (f.modo === "nuevo" && f.nombre.trim().length < 2) return setError("Ingresa el nombre completo del trabajador.");
    if (!tipo) return setError("Elige el EPP.");
    const cantidad = Number(f.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 999) return setError("La cantidad va de 1 a 999.");
    if (!f.fechaEntrega) return setError("Ingresa la fecha de entrega.");
    if (renovacion && renovacion <= f.fechaEntrega) return setError("La fecha de renovación tiene que ser posterior a la fecha de entrega.");
    setGuardando(true);
    try {
      await onGuardar(
        {
          empresa: f.empresa,
          dni: f.dni,
          // El nombre va siempre: si la persona aún no está en esta empresa,
          // el backend la vincula; si ya está, lo ignora.
          nombre: f.modo === "nuevo" ? f.nombre.trim() : (elegido?.nombre ?? f.nombre),
          tipoEppId: tipo.id,
          cantidad,
          motivo: f.motivo,
          fechaEntrega: f.fechaEntrega,
          fechaRenovacion: renovacion || null,
          comentario: f.comentario.trim() || null,
        },
        dato?.entrega?.id
      );
      onClose();
    } catch (err) {
      setError(err.message || "No se pudo guardar la entrega.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      open={open}
      ocupado={guardando}
      title={editando ? "Editar entrega de EPP" : "Nueva entrega de EPP"}
      subtitle={editando ? `Registró ${dato.entrega.registradoPor ?? "—"}, ${dato.entrega.registradoEn}.` : "Queda registrado que la entregaste tú."}
      onClose={onClose}
    >
      <form onSubmit={enviar} noValidate>
        <p className={NOTA_OBLIGATORIOS}>El comentario es opcional; lo demás es obligatorio.</p>

        <fieldset className={CAMPO}>
          <legend>Empresa</legend>
          <CompanyChoice name="empresaEntregaEpp" value={f.empresa} onChange={(v) => set({ empresa: v })} />
        </fieldset>

        <div className={CAMPO}>
          <span className={TITULO_CAMPO}>Trabajador</span>
          {f.modo === "lista" ? (
            <>
              <SelectorPersonal
                trabajadores={personal}
                value={f.dni}
                onChange={(dni) => set({ dni, nombre: personal.find((p) => p.dni === dni)?.nombre ?? "" })}
                sinCoincidencias="No hay personal registrado que coincida"
              />
              {elegido && f.empresa && !elegido.empresas.includes(f.empresa) && (
                <p className={AYUDA}>Todavía no está en {nombreEmpresa(f.empresa)}: al guardar quedará registrado ahí (sin contrato).</p>
              )}
              {!f.dni && (
                <button type="button" className={C.ENLACE_MODO} onClick={() => set({ modo: "nuevo", dni: "", nombre: "" })}>
                  ¿No está en la lista? Registrar trabajador nuevo
                </button>
              )}
            </>
          ) : (
            <>
              <div className={FILA}>
                <label>
                  DNI
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    autoComplete="off"
                    value={f.dni}
                    onChange={(e) => set({ dni: e.target.value.replace(/\D/g, "") })}
                    placeholder="Ej. 45678912"
                  />
                </label>
                <label>
                  Nombre completo
                  <input type="text" maxLength={120} value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Apellidos y nombres" />
                </label>
              </div>
              {registrado ? (
                <p className={AYUDA} role="status">
                  Ese DNI ya está registrado como <b>{registrado.nombre}</b>.{" "}
                  <button type="button" className="link-button" onClick={() => set({ modo: "lista", dni: registrado.dni, nombre: registrado.nombre })}>
                    Usar ese trabajador
                  </button>
                </p>
              ) : (
                <p className={AYUDA}>Queda registrado solo para EPP en esta empresa: no es un contrato ni aparece en RRHH.</p>
              )}
              <button type="button" className={C.ENLACE_MODO} onClick={() => set({ modo: "lista", dni: "", nombre: "" })}>
                Elegir de la lista
              </button>
            </>
          )}
        </div>

        <div className={FILA}>
          <div className={CAMPO}>
            <label>
              EPP
              <select value={f.tipoEppId} onChange={(e) => set({ tipoEppId: e.target.value, manual: false })}>
                <option value="">Elige el EPP…</option>
                {tiposElegibles.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                    {t.activo ? "" : " (desactivado)"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Cantidad
              <input type="number" inputMode="numeric" min={1} max={999} step={1} value={f.cantidad} onChange={(e) => set({ cantidad: e.target.value })} />
            </label>
          </div>
        </div>

        <div className={CAMPO}>
          <label>
            Motivo de entrega
            <select value={f.motivo} onChange={(e) => set({ motivo: e.target.value })}>
              {Object.entries(MOTIVOS_EPP).map(([valor, m]) => (
                <option key={valor} value={valor}>
                  {m.letra} · {m.texto}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={FILA}>
          <div className={CAMPO}>
            <label>
              Fecha de entrega
              <input type="date" value={f.fechaEntrega} onChange={(e) => set({ fechaEntrega: e.target.value })} />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Fecha de renovación
              <input
                type="date"
                value={renovacion}
                min={f.fechaEntrega || undefined}
                disabled={f.noRenueva}
                onChange={(e) => set({ fechaRenovacion: e.target.value, manual: true })}
              />
            </label>
          </div>
        </div>
        <p className={AYUDA}>
          {f.noRenueva
            ? "Sin fecha de renovación: no avisará."
            : !tipo
              ? "Se calcula con la vida útil del EPP elegido."
              : !tipo.vidaUtilMeses
                ? `${tipo.nombre} no tiene vida útil: escribe la fecha si se renueva.`
                : f.manual && renovacion !== calculada
                  ? `Corregida a mano (la calculada es ${textoDia(calculada)}). `
                  : `Calculada: entrega + ${textoMeses(tipo.vidaUtilMeses)}. Puedes corregirla.`}
          {!f.noRenueva && f.manual && calculada && renovacion !== calculada && (
            <button type="button" className="link-button" onClick={() => set({ manual: false, fechaRenovacion: "" })}>
              Usar la calculada
            </button>
          )}
        </p>
        <label className={C.CASILLA}>
          <input className={C.CASILLA_INPUT} type="checkbox" checked={f.noRenueva} onChange={(e) => set({ noRenueva: e.target.checked, manual: e.target.checked ? f.manual : false })} />
          No se renueva (ej. el trabajador ya no está)
        </label>

        <div className={CAMPO}>
          <label>
            Comentario
            <textarea rows={2} maxLength={COMENTARIO_MAX} value={f.comentario} onChange={(e) => set({ comentario: e.target.value })} placeholder="Opcional: talla, marca, observaciones…" />
          </label>
        </div>

        {error && (
          <p className={ERROR_CAMPO} role="alert">
            {error}
          </p>
        )}

        <ModalActions onCancel={onClose}>
          <BotonCarga type="submit" cargando={guardando}>
            {editando ? "Guardar cambios" : "Registrar entrega"}
          </BotonCarga>
        </ModalActions>
      </form>
    </Modal>
  );
}
