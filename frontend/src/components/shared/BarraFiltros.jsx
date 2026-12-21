import { useId, useState } from "react";
import { Modal } from "./Modal";
import { CAMPO, ACCIONES, BOTON_SECUNDARIO } from "./clasesModal";
import { IconClose, IconFiltros } from "../icons/Icons";

/* Barra de búsqueda y filtros de los listados (Operaciones, RRHH y Finanzas).

   Escritorio (más de 960 px): la búsqueda y los selectores en una sola fila,
   como siempre, y «Limpiar filtros» al final si hay alguno puesto.

   Tablet y celular (960 px o menos): la búsqueda y, a su lado, «Filtros (n)»
   con el número de filtros puestos. El botón abre los selectores en un
   panel (Modal variante «hoja»: en celular, una hoja inferior; en tablet,
   el modal de siempre), con foco atrapado, Escape para cerrar y el foco de
   vuelta en el botón. Los filtros se aplican al momento: el listado de
   atrás ya está filtrado al cerrar. Debajo de la búsqueda, los filtros
   puestos como chips: tocar uno lo quita; «Limpiar filtros» quita todos.
   Antes, en un celular de 360 px, la búsqueda y tres selectores apilados
   ocupaban casi media pantalla antes del primer resultado.

   La búsqueda no cuenta como filtro: se ve y se borra en su propio campo.

   Clases que quedan como gancho: filters y search (filters.css,
   responsive.css, controles.css, foco.css: aspecto, foco y alto táctil).
   En tablet y celular, responsive.css le da a .search flex-basis 100% para
   que ocupe su propia fila; acá va dentro de una fila sin salto de línea
   junto al botón, así que se encoge lo justo para dejarle lugar. En
   escritorio esa fila es display: contents y no cambia nada. */

const FILA_BUSQUEDA = "flex w-full min-w-0 items-center gap-2.5 lg:contents";
const BOTON_FILTROS = `${BOTON_SECUNDARIO} shrink-0 gap-2 whitespace-nowrap lg:hidden`;
const LIMPIAR = "link-button mt-0 whitespace-nowrap text-sm";
const CHIPS = "-mt-2 mb-4 flex flex-wrap items-center gap-2 lg:hidden";
// Chip: 32 px visibles; el área que responde al toque crece hasta 44 px sin
// cambiar el diseño (after: con margen negativo).
const CHIP = `relative inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-(--radio-pildora) border border-control
  [background:var(--card)] py-1 pr-2 pl-3 text-[13px] font-medium text-text cursor-pointer
  [transition:background-color_var(--duracion-1)_var(--curva-estandar),border-color_var(--duracion-1)_var(--curva-estandar)]
  hover:border-(--campo-borde-hover) hover:[background:var(--control-fondo-hover)]
  after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-['']`;
const CHIP_TEXTO = "min-w-0 truncate";
const CHIP_X = "shrink-0 text-muted";
// Filtro de fecha (tipo "fecha", Entrega de EPP: desde / hasta): el mismo
// aspecto que los selectores de .filters (filters.css), con su nombre a la
// vista porque un campo de fecha no tiene una opción «Todas…» que lo diga.
const FECHA_ETIQUETA = "inline-flex shrink-0 items-center gap-1.5 text-[13px] text-muted";
const FECHA_CAMPO = `h-(--control-height-md) rounded border border-control [background:var(--card)] px-2.5 font-body text-[13px]
  text-muted`;

/** "2026-12-05" → "05/12/2026" (chips). */
const fechaCorta = (dia) => dia.split("-").reverse().join("/");

/**
 * @param {object} props
 * @param {{id:string, etiqueta:string, placeholder:string, valor:string, onCambio:Function}} props.busqueda
 * @param {Array<{id:string, etiqueta:string, todos:string, valor:string, onCambio:Function, opciones:Array<{valor:string, texto:string, corto?:string}>, tipo?:"fecha", min?:string, max?:string}>} props.filtros
 *   Cada selector. `etiqueta` ("Empresa") es el nombre del filtro (etiqueta en
 *   el panel y en el chip); `todos` ("Todas las empresas"), la opción vacía.
 *   `corto`, si está, es lo que muestra el chip en vez de `texto` (para que
 *   un chip no ocupe toda la fila en celular).
 *   Con `tipo: "fecha"` es un campo de fecha ("AAAA-MM-DD"; sin `todos` ni
 *   `opciones`; `min` y `max` opcionales) y el chip dice «Desde 05/12/2026».
 */
export default function BarraFiltros({ busqueda, filtros }) {
  const [panelAbierto, setPanelAbierto] = useState(false);
  const idPanel = useId();
  const puestos = filtros.filter((f) => f.valor);
  const textoDe = (f) => {
    if (f.tipo === "fecha") return `${f.etiqueta} ${fechaCorta(f.valor)}`;
    const o = f.opciones.find((x) => x.valor === f.valor);
    return o ? (o.corto ?? o.texto) : f.valor;
  };
  const limpiar = () => puestos.forEach((f) => f.onCambio(""));

  return (
    <>
      {/* lg:flex-wrap: si en escritorio no caben todos (Entrega de EPP tiene
          seis), pasan a la fila siguiente en vez de salirse de la pantalla. */}
      <div className="filters lg:flex-wrap">
        <div className={FILA_BUSQUEDA}>
          {/* lg:min-w: con muchos filtros, los selectores no aplastan la búsqueda. */}
          <div className="search lg:min-w-[220px]">
            <label htmlFor={busqueda.id} className="sr-only">
              {busqueda.etiqueta}
            </label>
            <input id={busqueda.id} type="search" placeholder={busqueda.placeholder} value={busqueda.valor} onChange={(e) => busqueda.onCambio(e.target.value)} />
          </div>
          {filtros.length > 0 && (
            <button
              type="button"
              className={BOTON_FILTROS}
              aria-haspopup="dialog"
              aria-expanded={panelAbierto}
              aria-controls={panelAbierto ? idPanel : undefined}
              onClick={() => setPanelAbierto(true)}
            >
              <IconFiltros width={16} height={16} />
              {puestos.length > 0 ? `Filtros (${puestos.length})` : "Filtros"}
            </button>
          )}
        </div>

        {filtros.map((f) =>
          f.tipo === "fecha" ? (
            <label key={f.id} className={`${FECHA_ETIQUETA} max-lg:hidden`}>
              {f.etiqueta}
              <input type="date" className={FECHA_CAMPO} value={f.valor} min={f.min} max={f.max} onChange={(e) => f.onCambio(e.target.value)} />
            </label>
          ) : (
            <select key={f.id} className="max-lg:hidden" value={f.valor} onChange={(e) => f.onCambio(e.target.value)} aria-label={`Filtrar por ${f.etiqueta.toLowerCase()}`}>
              <option value="">{f.todos}</option>
              {f.opciones.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </select>
          )
        )}
        {puestos.length > 0 && (
          <button type="button" className={`${LIMPIAR} max-lg:hidden`} onClick={limpiar}>
            Limpiar filtros
          </button>
        )}
      </div>

      {puestos.length > 0 && (
        <div className={CHIPS} role="group" aria-label="Filtros puestos">
          {puestos.map((f) => (
            <button key={f.id} type="button" className={CHIP} onClick={() => f.onCambio("")} aria-label={`Quitar el filtro ${f.etiqueta}: ${textoDe(f)}`}>
              <span className={CHIP_TEXTO}>{textoDe(f)}</span>
              <IconClose className={CHIP_X} width={14} height={14} />
            </button>
          ))}
          <button type="button" className={LIMPIAR} onClick={limpiar}>
            Limpiar filtros
          </button>
        </div>
      )}

      <Modal open={panelAbierto} onClose={() => setPanelAbierto(false)} title="Filtros" variant="hoja">
        <div id={idPanel}>
          {filtros.map((f) => (
            <div className={CAMPO} key={f.id}>
              <label htmlFor={`${idPanel}-${f.id}`}>{f.etiqueta}</label>
              {f.tipo === "fecha" ? (
                <input id={`${idPanel}-${f.id}`} type="date" value={f.valor} min={f.min} max={f.max} onChange={(e) => f.onCambio(e.target.value)} />
              ) : (
                <select id={`${idPanel}-${f.id}`} value={f.valor} onChange={(e) => f.onCambio(e.target.value)}>
                  <option value="">{f.todos}</option>
                  {f.opciones.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.texto}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
        <div className={ACCIONES}>
          <button type="button" className={BOTON_SECUNDARIO} onClick={limpiar}>
            Limpiar filtros
          </button>
          <button type="button" className="btn-primary" onClick={() => setPanelAbierto(false)}>
            Ver resultados
          </button>
        </div>
      </Modal>
    </>
  );
}
