import { IconCasco, IconChevronLeft, IconDownload, IconMoreVertical, IconPlus, IconTrash } from "../icons/Icons";
import MenuAcciones from "../shared/MenuAcciones";
import Esqueleto from "../shared/Esqueleto";
import EstadoVacio from "../shared/EstadoVacio";
import EstadoError from "../shared/EstadoError";
import EtiquetaEmpresa from "../shared/EtiquetaEmpresa";
import * as F from "../shared/clasesFicha";
import * as C from "./clasesEpp";
import { ESTADO_LABEL_EPP } from "../../hooks/useEppManager";

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function Resumen({ g, porTrabajador }) {
  return (
    <span className={F.RESUMEN}>
      {porTrabajador && <span className={C.DNI}>DNI {g.dni}</span>}
      <span>{plural(g.entregas.length, "entrega", "entregas")}</span>
      {!porTrabajador && <span>{plural(g.personas, "trabajador", "trabajadores")}</span>}
      {g.vencidas > 0 && <span className={F.CHIP_VENCIDO}>{plural(g.vencidas, "renovación vencida", "renovaciones vencidas")}</span>}
      {g.porRenovar > 0 && <span className={F.CHIP_POR_VENCER}>{g.porRenovar} por renovar</span>}
    </span>
  );
}

function Registro({ e, porTrabajador, mostrarEmpresa, onEditar, onEliminar }) {
  const titulo = porTrabajador ? e.tipo : e.trabajador;
  return (
    <li className={e.estado === "vencido" ? F.REGISTRO_VENCIDO : F.REGISTRO_NORMAL}>
      <div className={F.REGISTRO_CABECERA}>
        <span className={C.TITULO_REGISTRO}>
          <span className={C.TITULO_REGISTRO_TEXTO}>{titulo}</span>
          {!porTrabajador && <span className={C.DNI}>DNI {e.dni}</span>}
        </span>
        <span className={C.ESTADO_EPP[e.estado]}>
          <i className={C.ESTADO_PUNTO} />
          {ESTADO_LABEL_EPP[e.estado]}
        </span>
      </div>
      <p className={F.REGISTRO_FECHAS}>
        <span>Entregado {e.entrega}</span>
        <span>{e.renovacion ? `Renovación ${e.renovacion}` : "Sin fecha de renovación"}</span>
        <span>Cantidad {e.cantidad}</span>
        <span title={e.motivoTexto}>
          {e.motivoLetra} · {e.motivoTexto}
        </span>
        {mostrarEmpresa && <EtiquetaEmpresa empresa={e.empresa} corto />}
      </p>
      {e.comentario && <p className={C.COMENTARIO}>{e.comentario}</p>}
      <div className={C.PIE_REGISTRO}>
        <span className={C.AUDITORIA}>
          Registró {e.registradoPor ?? "—"}, {e.registradoEn}
          {e.editadoEn && ` · Editó ${e.editadoPor ?? "—"}, ${e.editadoEn}`}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <button className="btn-outline-sm" type="button" onClick={() => onEditar(e)} aria-label={`Editar la entrega de ${e.tipo} a ${e.trabajador} del ${e.entrega}`}>
            Editar
          </button>
          <MenuAcciones
            claseBoton="icon-btn"
            etiqueta={`Más acciones: entrega de ${e.tipo} a ${e.trabajador} del ${e.entrega}`}
            titulo="Más acciones"
            opciones={[{ texto: "Eliminar", icono: IconTrash, peligro: true, onSelect: () => onEliminar(e) }]}
          >
            <IconMoreVertical width={16} height={16} />
          </MenuAcciones>
        </span>
      </div>
    </li>
  );
}

/**
 * Entregas agrupadas en fichas: una por tipo de EPP («Por EPP») o una por
 * trabajador («Por trabajador»). Al abrir una ficha: sus entregas (la más
 * reciente arriba), «Nueva entrega» con ese tipo o trabajador ya elegido y
 * su kardex.
 */
export default function FichasEntregas({
  porTrabajador, cargando, error, onReintentar, grupos, hayFiltrosActivos, sinTipos,
  fichaAbierta, fijarFicha, onNueva, onEditar, onEliminar, onKardex,
}) {
  if (cargando) return <Esqueleto forma="filas" cantidad={5} texto="Cargando entregas de EPP…" />;
  if (error) return <EstadoError error={error} onReintentar={onReintentar} />;
  if (grupos.length === 0) {
    return (
      <EstadoVacio
        icono={IconCasco}
        titulo={hayFiltrosActivos ? "No hay entregas con estos filtros" : "Todavía no hay entregas de EPP"}
        descripcion={
          hayFiltrosActivos
            ? "Prueba ajustando los filtros de búsqueda."
            : sinTipos
              ? "Primero agrega los tipos de EPP en la pestaña «Tipos de EPP»."
              : "Registra la primera entrega: trabajador, EPP, cantidad y motivo."
        }
        accionLabel={hayFiltrosActivos || sinTipos ? undefined : "Nueva entrega"}
        onAccion={hayFiltrosActivos || sinTipos ? undefined : () => onNueva({})}
      />
    );
  }

  return (
    <ul className={F.FICHAS}>
      {grupos.map((g) => {
        const abierta = fichaAbierta(g.clave);
        const fichaId = `ficha-epp-${g.clave}`;
        const preset = porTrabajador ? { personalId: g.personalId } : { tipoEppId: g.tipoEppId };
        return (
          <li key={g.clave} className={abierta ? F.FICHA_ABIERTA : F.FICHA_CERRADA}>
            <button type="button" className={F.CABECERA} aria-expanded={abierta} aria-controls={fichaId} onClick={() => fijarFicha(g.clave, !abierta)}>
              <span className={C.AVATAR} aria-hidden="true">
                {porTrabajador ? g.iniciales : <IconCasco width={16} height={16} />}
              </span>
              <span className={F.INFO}>
                <span className={F.NOMBRE}>{g.titulo}</span>
                <span className={C.EMPRESAS}>
                  {g.empresas.map((e) => (
                    <EtiquetaEmpresa key={e} empresa={e} corto />
                  ))}
                </span>
                <Resumen g={g} porTrabajador={porTrabajador} />
              </span>
              <span className={abierta ? F.FLECHA_ABIERTA : F.FLECHA_CERRADA} aria-hidden="true">
                <IconChevronLeft className={abierta ? F.FLECHA_ICONO_ABIERTA : F.FLECHA_ICONO_CERRADA} width={18} height={18} />
              </span>
            </button>

            {abierta && (
              <div className={F.DETALLE} id={fichaId}>
                <div className={C.ACCIONES_FICHA}>
                  <button type="button" className={`btn-primary ${C.ACCION_FICHA}`} onClick={() => onNueva(preset)}>
                    <IconPlus width={13} height={13} /> Nueva entrega
                  </button>
                  <button
                    type="button"
                    className={`btn-outline-sm btn-outline-sm--primario ${C.ACCION_FICHA}`}
                    onClick={() =>
                      onKardex(
                        porTrabajador
                          ? { personal: { id: g.personalId, nombre: g.titulo, empresas: g.empresas }, titulo: `Kardex de ${g.titulo}` }
                          : { tipos: [g.tipoEppId], titulo: `Kardex de ${g.titulo}` }
                      )
                    }
                  >
                    <IconDownload width={14} height={14} /> Descargar kardex
                  </button>
                </div>
                <ul className={F.REGISTROS}>
                  {g.entregas.map((e) => (
                    <Registro key={e.id} e={e} porTrabajador={porTrabajador} mostrarEmpresa={g.empresas.length > 1} onEditar={onEditar} onEliminar={onEliminar} />
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
