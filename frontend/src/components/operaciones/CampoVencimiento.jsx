import { patchVencimiento, textoDia, textoMeses, vencimientoCalculado } from "../../utils/vigenciaInspeccion";
import { CAMPO, OBLIGATORIO } from "../shared/clasesModal";

// Nota debajo del campo: neutra (calculado), ámbar (corregida a mano o
// propuesta de recálculo). Botón de texto ("Usar la calculada").
const NOTA = "mt-1.5 mb-0 text-xs leading-snug";
const NOTA_TONO = { info: "text-success-dark", aviso: "text-volt-dark", neutro: "text-muted" };
const BOTON = "link-button ml-1 text-xs font-semibold [&&]:text-link";

/**
 * Campo "Fecha de vencimiento" según la vigencia del tipo de equipo.
 *
 * modo "auto" (alta e inspección aprobada): con vigencia, la fecha se
 *   rellena sola (inspección + N meses) y se recalcula si cambian el tipo
 *   o la inspección, salvo que el usuario ya la haya corregido a mano (se
 *   avisa y se ofrece recalcular).
 * modo "proponer" (Editar): nunca cambia sola; si cambian la inspección o
 *   el tipo, se propone la fecha calculada con un botón.
 * Sin vigencia, en los dos modos, funciona como siempre (a mano).
 *
 * `original` (solo "proponer"): { fechaInspeccion, categoria, manual } del equipo guardado.
 */
export default function CampoVencimiento({ valores, vigenciaMeses, onChange, modo = "auto", original = null, categoria = "", requerido = true, etiqueta = "Fecha de vencimiento" }) {
  const calculada = vencimientoCalculado(valores.fechaInspeccion, vigenciaMeses);
  const auto = modo === "auto" && !!vigenciaMeses;
  const mostrado = auto && !valores.vencimientoManual ? calculada : valores.fechaVencimiento || "";
  const meses = vigenciaMeses ? textoMeses(vigenciaMeses) : "";

  function cambiar(v) {
    onChange(auto ? patchVencimiento(v, calculada) : { fechaVencimiento: v });
  }

  let nota = null;
  if (vigenciaMeses && auto) {
    if (!valores.vencimientoManual) {
      nota = calculada
        ? { tono: "info", texto: `Calculado: ${meses} según el tipo.` }
        : { tono: "neutro", texto: `Se calcula sola al poner la fecha de inspección (${meses} según el tipo).` };
    } else if (calculada && valores.vencimientoBase !== calculada) {
      nota = {
        tono: "aviso",
        texto: `Cambiaste el tipo o la fecha de inspección, pero esta fecha la corregiste a mano y no se recalculó. Según el tipo (${meses}) sería el ${textoDia(calculada)}.`,
        boton: "Recalcular",
      };
    } else {
      nota = {
        tono: "aviso",
        texto: calculada ? `Corregida a mano. Según el tipo (${meses}) sería el ${textoDia(calculada)}.` : `Corregida a mano.`,
        boton: calculada ? "Usar la calculada" : null,
      };
    }
  } else if (vigenciaMeses && modo === "proponer" && original) {
    const cambioFecha = valores.fechaInspeccion !== original.fechaInspeccion || categoria !== original.categoria;
    if (calculada && mostrado === calculada) {
      nota = { tono: "info", texto: `Coincide con la vigencia del tipo: ${meses}.` };
    } else if (calculada && cambioFecha) {
      nota = {
        tono: "aviso",
        texto: `${categoria !== original.categoria ? "Cambiaste el tipo" : "Cambiaste la fecha de inspección"}. Con la vigencia del tipo (${meses}) vencería el ${textoDia(calculada)}.${original.manual ? " La fecha actual se había ingresado a mano: no se cambia sola." : ""}`,
        boton: `Usar ${textoDia(calculada)}`,
      };
    } else if (original.manual) {
      nota = { tono: "neutro", texto: `Ingresada a mano (el tipo indica ${meses}).` };
    }
  }

  return (
    <div className={CAMPO}>
      <label>
        <span>
          {etiqueta}
          {requerido && <span className={OBLIGATORIO} aria-hidden="true"> *</span>}
        </span>
        <input
          type="date"
          required={requerido}
          aria-required={requerido ? "true" : undefined}
          min={valores.fechaInspeccion || undefined}
          value={mostrado}
          onChange={(e) => cambiar(e.target.value)}
        />
      </label>
      {nota && (
        <p className={`${NOTA} ${NOTA_TONO[nota.tono]}`} role="status">
          {nota.texto}
          {nota.boton && (
            <button type="button" className={BOTON} onClick={() => onChange(auto ? { fechaVencimiento: calculada, vencimientoManual: false, vencimientoBase: "" } : { fechaVencimiento: calculada })}>
              {nota.boton}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
