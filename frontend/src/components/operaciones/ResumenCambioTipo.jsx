import { resumenCambioTipo } from "../../services/vehiculosService";

/** Contenido del aviso previo a cambiar el tipo de un vehículo: qué pasa con cada documento. */
export default function ResumenCambioTipo({ documentos, tipoNuevo }) {
  const r = resumenCambioTipo(documentos, tipoNuevo);
  const grupos = [
    ["Se mantienen", r.mantienen],
    ["Vuelven a contar", r.vuelven],
    [`No corresponden a ${tipoNuevo} (se conservan aparte, sin alertas)`, r.otroTipo],
    ["Se agregan", r.agregan],
    ["Quedan pendientes (sin vencimiento, sin alertas hasta cargarlo)", r.pendientes],
    ["Se eliminan, porque los desmarcaste (fechas y archivo)", r.eliminan],
  ].filter(([, nombres]) => nombres.length > 0);

  if (grupos.length === 0) return "El vehículo no tiene documentos: solo cambia su tipo.";
  return (
    <dl className="m-0 flex flex-col gap-3">
      {grupos.map(([titulo, nombres]) => (
        <div key={titulo}>
          <dt className="font-semibold text-text">{titulo}</dt>
          <dd className="m-0">{nombres.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}
