import { AvisoVencimiento } from "../shared/Modal";
import { CAMPOS_EQUIPO, hoyEnPeru } from "./camposEquipo";
import { CAMPO, FILA, NOTA_OBLIGATORIOS, OBLIGATORIO } from "../shared/clasesModal";
import CampoVencimiento from "./CampoVencimiento";

/**
 * Campos del tipo de equipo elegido, todos obligatorios (marcados con *).
 * Si se cambia de tipo con datos escritos, los que ya no aplican quedan
 * ocultos y no se guardan (ver valoresParaEnviar).
 */
export default function CamposEquipo({ campos, valores, onChange, vigenciaMeses = null, modoVencimiento = "auto", original = null, categoria = "" }) {
  const cambiar = (campo, valor) => onChange({ ...valores, [campo]: valor });
  const hoy = hoyEnPeru();
  // Pares de 2 columnas en escritorio; en celular se apilan (form-row).
  const textos = campos.filter((c) => !CAMPOS_EQUIPO[c].fecha);
  const fechas = campos.filter((c) => CAMPOS_EQUIPO[c].fecha);

  function campoInput(campo) {
    if (campo === "fechaVencimiento") {
      return (
        <CampoVencimiento
          key={campo}
          valores={valores}
          vigenciaMeses={vigenciaMeses}
          modo={modoVencimiento}
          original={original}
          categoria={categoria}
          onChange={(patch) => onChange({ ...valores, ...patch })}
        />
      );
    }
    const meta = CAMPOS_EQUIPO[campo];
    const extra = meta.fecha
      ? {
          type: "date",
          ...(campo === "fechaFabricacion" ? { max: hoy } : {}),
        }
      : { type: "text", maxLength: meta.maxLength, placeholder: meta.placeholder, ...meta.props };
    return (
      <div className={CAMPO} key={campo}>
        <label>
          <span>
            {meta.etiqueta}
            <span className={OBLIGATORIO} aria-hidden="true"> *</span>
          </span>
          <input
            {...extra}
            required
            aria-required="true"
            value={valores[campo] ?? ""}
            onChange={(e) => {
              let v = e.target.value;
              if (meta.soloNumeros) v = v.replace(/\D/g, "");
              if (meta.mayusculas) v = v.toUpperCase();
              cambiar(campo, v);
            }}
          />
        </label>
      </div>
    );
  }

  return (
    <>
      <p className={NOTA_OBLIGATORIOS}>
        Los campos con <span className={OBLIGATORIO}>*</span> son obligatorios.
      </p>
      <div className={FILA}>{textos.map(campoInput)}</div>
      <div className={FILA}>{fechas.map(campoInput)}</div>
      {campos.includes("fechaVencimiento") && (
        <AvisoVencimiento
          hint="días antes del vencimiento de la inspección (1 a 365)"
          value={valores.diasAnticipacion}
          onChange={(v) => cambiar("diasAnticipacion", v)}
        />
      )}
    </>
  );
}
