import { useState } from "react";
import * as vigenciasService from "../../services/vigenciasService";
import { textoConteoEquipos } from "../../services/equiposService";
import { useAsyncList } from "../../hooks/useAsyncList";
import { useToast } from "../../context/ToastContext";
import Loading from "../shared/Loading";
import EstadoError from "../shared/EstadoError";
import EstadoVacio from "../shared/EstadoVacio";
import { BotonCarga } from "../shared/Carga";
import { textoMeses } from "../../utils/vigenciaInspeccion";

// Explicación arriba de la lista.
const EXPLICACION = "mb-4 max-w-[72ch] rounded bg-volt-tint px-4 py-3.5 text-[13px] leading-[1.55] text-volt-dark [&_p]:m-0 [&_p+p]:mt-1.5";
// Lista: una fila por tipo. En celular, el nombre arriba y la vigencia y
// los botones abajo, a todo el ancho.
const LISTA = "m-0 list-none overflow-hidden rounded-lg border border-border p-0 [background:var(--card)] [box-shadow:var(--shadow-sm)]";
const FILA = "flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-t-border px-4 py-3.5 first:border-t-0";
const TIPO = "min-w-0 flex-1 basis-[220px]";
const NOMBRE = "text-[14px] font-semibold text-text";
const DETALLE = "mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted";
const MARCA = "rounded-[999px] bg-paper px-2 py-0.5 text-[11px] font-semibold text-muted border border-border";
const VIGENCIA = "min-w-[96px] text-[13.5px] font-semibold text-text [font-variant-numeric:tabular-nums]";
const SIN_VIGENCIA = "min-w-[96px] text-[13px] text-muted";
const ACCIONES = "flex items-center gap-1.5 max-md:ml-auto";
const EDICION = "flex w-full flex-wrap items-center gap-2 md:w-auto";
const ENTRADA = "h-[38px] w-20 rounded border border-control px-2 text-center [font-family:var(--font-mono)] text-[14px] font-semibold [background:var(--card)]";
const UNIDAD = "text-[13px] text-muted";
const ERROR = "w-full text-[12px] text-danger-dark";

function FilaVigencia({ tipo, onGuardado }) {
  const { mostrarToast } = useToast();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  function abrir() {
    setValor(tipo.vigenciaMeses ? String(tipo.vigenciaMeses) : "");
    setError("");
    setEditando(true);
  }

  async function guardar(vigenciaMeses) {
    if (vigenciaMeses !== null && (!Number.isInteger(vigenciaMeses) || vigenciaMeses < 1 || vigenciaMeses > 60)) {
      setError("Escribe un número entero de meses, de 1 a 60.");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      const actualizado = await vigenciasService.actualizarVigencia(tipo.id, vigenciaMeses);
      onGuardado(actualizado);
      setEditando(false);
      mostrarToast(vigenciaMeses ? `${tipo.nombre}: vigencia de ${textoMeses(vigenciaMeses)}` : `${tipo.nombre}: sin vigencia`, { tipo: "success" });
    } catch (err) {
      setError(err.message || "No se pudo guardar la vigencia.");
    } finally {
      setGuardando(false);
    }
  }

  const idEntrada = `vigencia-${tipo.id}`;
  return (
    <li className={FILA}>
      <div className={TIPO}>
        <div className={NOMBRE}>{tipo.nombre}</div>
        <div className={DETALLE}>
          <span>{textoConteoEquipos(tipo)}</span>
          {!tipo.activo && <span className={MARCA}>Desactivado</span>}
          {tipo.antigua && <span className={MARCA}>Versión anterior</span>}
        </div>
      </div>

      {editando ? (
        <form
          className={EDICION}
          onSubmit={(e) => {
            e.preventDefault();
            guardar(valor.trim() === "" ? null : Number(valor));
          }}
        >
          <label htmlFor={idEntrada} className="sr-only">
            Vigencia de {tipo.nombre} en meses
          </label>
          <input
            id={idEntrada}
            className={ENTRADA}
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            step={1}
            placeholder="—"
            autoFocus
            value={valor}
            onChange={(e) => setValor(e.target.value.replace(/\D/g, "").slice(0, 2))}
            aria-describedby={error ? `${idEntrada}-error` : undefined}
          />
          <span className={UNIDAD}>meses</span>
          <BotonCarga className="btn-primary" type="submit" cargando={guardando} textoCargando="Guardando…">
            Guardar
          </BotonCarga>
          <button className="btn-outline-sm" type="button" disabled={guardando} onClick={() => setEditando(false)}>
            Cancelar
          </button>
          {tipo.vigenciaMeses && (
            <button className="link-button text-[13px]" type="button" disabled={guardando} onClick={() => guardar(null)}>
              Quitar vigencia
            </button>
          )}
          {error && (
            <p className={ERROR} id={`${idEntrada}-error`} role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <>
          {tipo.vigenciaMeses ? <span className={VIGENCIA}>{textoMeses(tipo.vigenciaMeses)}</span> : <span className={SIN_VIGENCIA}>Sin vigencia</span>}
          <div className={ACCIONES}>
            <button className="btn-outline-sm" type="button" onClick={abrir} aria-label={`Editar la vigencia de ${tipo.nombre}`}>
              {tipo.vigenciaMeses ? "Editar" : "Definir"}
            </button>
          </div>
        </>
      )}
    </li>
  );
}

/**
 * Administración > "Vigencias de inspección" (solo SuperAdmin). Meses de
 * vigencia de cada tipo de equipo: con ellos se calcula la fecha de
 * vencimiento al registrar un equipo y al aprobar una inspección.
 */
export default function VigenciasInspeccion() {
  const { data: tipos, setData: setTipos, loading, error, reload } = useAsyncList((signal) => vigenciasService.listarVigencias({ signal }), []);

  return (
    <section aria-labelledby="titulo-vigencias">
      <h2 id="titulo-vigencias" className="sr-only">
        Vigencias de inspección
      </h2>
      <div className={EXPLICACION}>
        <p>
          La fecha de vencimiento de un equipo se calcula sola: <strong>fecha de inspección + los meses de su tipo</strong>, al registrar un equipo y al aprobar
          una inspección. Quien registra puede corregirla a mano. Si un tipo no tiene vigencia, la fecha se escribe a mano, como siempre.
        </p>
        <p>Cambiar una vigencia solo afecta a los registros nuevos: los equipos que ya existen conservan sus fechas.</p>
      </div>

      {loading ? (
        <Loading texto="Cargando tipos de equipo…" />
      ) : error ? (
        <EstadoError error={error} onReintentar={reload} />
      ) : tipos.length === 0 ? (
        <EstadoVacio titulo="No hay tipos de equipo" descripcion="Se crean en Operaciones > Equipos > Tipos de equipo." />
      ) : (
        <ul className={LISTA}>
          {tipos.map((t) => (
            <FilaVigencia key={t.id} tipo={t} onGuardado={(act) => setTipos((prev) => prev.map((x) => (x.id === act.id ? act : x)))} />
          ))}
        </ul>
      )}
    </section>
  );
}
