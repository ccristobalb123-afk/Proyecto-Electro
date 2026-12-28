/** Contenido del diálogo de eliminar definitivamente un equipo de baja: qué se borrará. */
export default function ResumenEliminarEquipo({ resumen }) {
  const filas = [
    ["Fotos", resumen.fotos],
    ["Eventos de su hoja de vida", resumen.eventos],
    ["Asignaciones", resumen.asignaciones],
    ["Avisos de vencimiento enviados", resumen.avisos],
    ["Archivos (miniaturas de sus fotos)", resumen.archivos],
  ];
  return (
    <>
      <p className="m-0">
        {resumen.categoria}, de {resumen.empresa}. Se borrará de forma permanente, junto con:
      </p>
      <dl className="my-3 flex flex-col gap-1">
        {filas.map(([nombre, cantidad]) => (
          <div key={nombre} className="flex justify-between gap-4">
            <dt>{nombre}</dt>
            <dd className="m-0 font-semibold text-text tabular-nums">{cantidad}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0">Esta acción no se puede deshacer.</p>
    </>
  );
}
