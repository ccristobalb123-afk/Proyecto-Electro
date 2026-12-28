import { useState } from "react";
import { IconEye, IconTrash, IconCamera, IconTruck, IconUser, IconMoreVertical } from "../icons/Icons";
import MenuAcciones from "../shared/MenuAcciones";
import Esqueleto from "../shared/Esqueleto";
import EstadoVacio from "../shared/EstadoVacio";
import EstadoError from "../shared/EstadoError";
import { Spinner } from "../shared/Carga";
import Lightbox from "../shared/Lightbox";

import { ESTADOS_EQUIPO as ESTADOS } from "../../services/equiposService";
import { CAMPOS_EQUIPO, hoyEnPeru } from "./camposEquipo";
import * as C from "./clasesEquipos";
import { urlMiniatura } from "../../utils/fotosEquipo";

// "En mantenimiento desde el 11 nov 2026 (5 días)". Sin fecha registrada
// (datos antiguos) no se muestra: no se inventa.
function textoMantenimientoDesde(eq) {
  if (!eq.mantenimientoDesde || !eq.mantenimientoDesdeIso) return null;
  const dias = Math.round((Date.parse(hoyEnPeru()) - Date.parse(eq.mantenimientoDesdeIso)) / 86_400_000);
  const cuanto = dias <= 0 ? "hoy" : dias === 1 ? "1 día" : `${dias} días`;
  return `En mantenimiento desde el ${eq.mantenimientoDesde} (${cuanto})`;
}

// Datos de la tarjeta según el tipo (las fechas de inspección van aparte,
// y el campo que identifica al equipo ya está en la cabecera).
function camposDeLaTarjeta(eq, tipo) {
  if (!tipo || tipo.antigua) return Object.entries(eq.camposValores || {});
  const valor = (c) => (c === "fechaFabricacion" ? eq.fechaFabricacion : eq[c]);
  return tipo.campos
    .filter((c) => c !== tipo.identificador && c !== "fechaInspeccion" && c !== "fechaVencimiento")
    .map((c) => [CAMPOS_EQUIPO[c].etiqueta, valor(c) ?? "—"]);
}

export default function EquiposGrid({
  cargando,
  error,
  onReintentar,
  equiposPorCategoria,
  tipos = [],
  hayFiltrosActivos,
  viendoDeBaja,
  puedeEliminar,
  onNuevo,
  onInspeccionar,
  onDevolver,
  onRenovar,
  onReasignar,
  onVerHistorial,
  onDarBaja,
  onCambiarEstado,
  onEditarFotos,
  onEditar,
  onEliminar,
  equipoOcupado,
}) {
  const [fotoMaximizada, setFotoMaximizada] = useState(null);

  if (cargando) return <Esqueleto forma="tarjetas" cantidad={6} grilla={C.GRILLA} texto="Cargando equipos…" />;
  if (error) return <EstadoError error={error} onReintentar={onReintentar} />;

  return (
    <div className={C.GRUPOS}>
      {equiposPorCategoria.length === 0 && (
        <EstadoVacio
          titulo={hayFiltrosActivos ? "No hay equipos que coincidan con el filtro" : "No hay equipos registrados todavía"}
          descripcion={!hayFiltrosActivos ? undefined : viendoDeBaja ? "Prueba ajustando los filtros." : "Prueba ajustando los filtros. Los equipos de baja solo se ven con el filtro de estado «De baja»."}
          accionLabel={hayFiltrosActivos ? undefined : "Nuevo equipo"}
          onAccion={onNuevo}
        />
      )}
      {equiposPorCategoria.map(({ categoria, items }) => (
        <section key={categoria}>
          <div className={C.GRUPO_CABECERA}>
            <h3 className={`font-display ${C.GRUPO_TITULO}`}>{categoria}</h3>
            <span className={C.GRUPO_CONTADOR}>{items.length}</span>
          </div>

          {/* Las tarjetas de una misma fila se igualan en alto solas (align-items: stretch) */}
          <div className={C.GRILLA}>
            {items.map((eq) => {
              const tipo = tipos.find((t) => t.nombre === eq.categoria);
              const campos = camposDeLaTarjeta(eq, tipo);
              const conReglas = tipo && !tipo.antigua;
              return (
                <div key={eq.id} className={C.TARJETA}>
                  <div className={C.CABECERA}>
                    <div>
                      <div className={C.CODIGO}>
                        {!eq.codigo && eq.serial && <span className={C.CODIGO_TIPO}>Serial </span>}
                        {eq.identificador}
                      </div>
                      <div className={C.TIPO}>{eq.categoria}</div>
                    </div>
                    <span className={C.ESTADO_EQUIPO[eq.estado]}><i className={C.ESTADO_PUNTO} />{ESTADOS[eq.estado]}</span>
                  </div>

                  <div className={C.CUERPO}>
                    <div className={C.FOTOS_CAJA}>
                      <div className={C.FOTOS}>
                        {(eq.fotos && eq.fotos.length > 0 ? eq.fotos : [null, null]).map((foto, i) =>
                          foto ? (
                            <button
                              key={i}
                              type="button"
                              className={C.FOTO_BOTON}
                              title="Ver foto en grande"
                              onClick={() => setFotoMaximizada(foto)}
                            >
                              <img className={C.FOTO_IMAGEN} src={urlMiniatura(foto)} alt={`${eq.identificador} — foto ${i + 1}`} loading="lazy" decoding="async" />
                            </button>
                          ) : (
                            <div key={i} className={C.FOTO_VACIA} />
                          )
                        )}
                      </div>
                      <button
                        className={C.FOTOS_EDITAR}
                        type="button"
                        title="Editar fotos"
                        onClick={() => onEditarFotos(eq)}
                      >
                        <IconCamera width={13} height={13} />
                      </button>
                    </div>

                    {eq.responsable && (
                      <div className={C.ASIGNADO}>
                        <span className={C.ETIQUETA_ASIGNADO}>Asignado a</span>
                        <span className={C.ASIGNADO_VALOR}>
                          {eq.asignadoA?.tipo === "persona" ? (
                            <IconUser className="flex-none" width={15} height={15} aria-label="Persona" aria-hidden="false" role="img" />
                          ) : (
                            <IconTruck className="flex-none" width={15} height={15} aria-label="Camión" aria-hidden="false" role="img" />
                          )}
                          {eq.responsable}
                        </span>
                      </div>
                    )}

                    {/* Vencido (pasó su fecha): bloqueado hasta renovar. */}
                    {eq.estado === "vencido" && (
                      <div className={C.AVISO_VENCIDO} role="status">
                        <span>
                          {eq.proxInspeccion ? `Venció el ${eq.proxInspeccion}. ` : ""}
                          {eq.responsable
                            ? `Sigue asignado a ${eq.responsable}, pero no se puede usar: devuélvelo o renueva sus fechas.`
                            : "No se puede asignar ni usar hasta renovar sus fechas."}
                        </span>
                        <button className={C.AVISO_VENCIDO_BOTON} type="button" onClick={() => onRenovar(eq)}>
                          Renovar fechas
                        </button>
                      </div>
                    )}

                    {/* En Mantenimiento con la fecha vencida (por ejemplo, en la
                        prueba): se ve Mantenimiento, pero la fecha vencida sigue a
                        la vista y desde acá se registra el resultado. */}
                    {eq.estado === "mantenimiento" && eq.vencidoPorFecha && (
                      <div className={C.AVISO_VENCIDO} role="status">
                        <span>
                          {eq.proxInspeccion ? `Venció el ${eq.proxInspeccion}. ` : ""}
                          No se puede usar hasta registrar la inspección aprobada.
                        </span>
                        <button className={C.AVISO_VENCIDO_BOTON} type="button" onClick={() => onRenovar(eq)}>
                          Registrar resultado de la prueba
                        </button>
                      </div>
                    )}

                    {eq.estado === "mantenimiento" && (eq.comentarioMantenimiento || eq.mantenimientoDesde) && (
                      <div className={C.ADVERTENCIA}>
                        <span className={C.ETIQUETA_ADVERTENCIA}>Qué tiene</span>
                        {eq.comentarioMantenimiento && <span className={C.ADVERTENCIA_VALOR}>{eq.comentarioMantenimiento}</span>}
                        {textoMantenimientoDesde(eq) && <span className={C.ADVERTENCIA_DETALLE}>{textoMantenimientoDesde(eq)}</span>}
                      </div>
                    )}

                    {campos.length > 0 && (
                      <div className={C.CAMPOS}>
                        {campos.map(([campo, valor]) => (
                          <div className={C.CAMPO} key={campo}>
                            <span className={C.ETIQUETA}>{campo}</span>
                            <span className={C.CAMPO_VALOR}>{valor}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {(conReglas || eq.ultInspeccion || eq.proxInspeccion) && (
                      <div className={C.INSPECCIONES}>
                        <div className={C.CAMPO}><span className={C.ETIQUETA}>Inspección</span><span>{eq.ultInspeccion || "—"}</span></div>
                        <div className={C.CAMPO}><span className={C.ETIQUETA}>Vencimiento</span><span>{eq.proxInspeccion || "—"}</span></div>
                      </div>
                    )}

                    {eq.faltantes?.length > 0 && (
                      <div className={C.AVISO_FALTAN}>
                        <span>Faltan datos: {eq.faltantes.join(", ")}.</span>
                        <button className={C.AVISO_FALTAN_BOTON} type="button" onClick={() => onEditar(eq)}>
                          Completar datos
                        </button>
                      </div>
                    )}
                  </div>

                  <div className={C.PIE}>
                    {equipoOcupado?.(eq.id) && (
                      <span className={C.ACTUALIZANDO} role="status">
                        <Spinner tamano={13} />
                        Actualizando…
                      </span>
                    )}
                    {/* display: contents — deshabilita todo el pie mientras se
                        actualiza el equipo (evita un segundo cambio a la vez). */}
                    <fieldset className="contents" disabled={equipoOcupado?.(eq.id)}>
                    {/* Visibles: la acción principal y el estado (abajo). Lo
                        demás, en «⋮»; «Eliminar definitivamente» al final, en
                        rojo, solo para el SuperAdmin y en equipos de baja. «Dar de baja» pide el motivo en su modal. */}
                    <div className={C.ACCIONES}>
                      <button className="btn-outline-sm" type="button" onClick={() => onInspeccionar(eq)}>
                        Actualizar inspección
                      </button>
                      <MenuAcciones
                        claseBoton="icon-btn ml-auto"
                        etiqueta={`Más acciones: equipo ${eq.identificador}`}
                        titulo="Más acciones"
                        opciones={[
                          // Devolver también si venció estando asignado; reasignar no.
                          eq.asignadoA && { texto: "Devolver", onSelect: () => onDevolver(eq) },
                          eq.estado === "asignado" && { texto: "Reasignar", onSelect: () => onReasignar(eq) },
                          { texto: "Ver hoja de vida", icono: IconEye, onSelect: () => onVerHistorial(eq) },
                          { texto: "Editar", onSelect: () => onEditar(eq) },
                          { texto: "Dar de baja", onSelect: () => onDarBaja(eq) },
                          puedeEliminar && eq.estado === "debaja" && { texto: "Eliminar definitivamente", icono: IconTrash, peligro: true, onSelect: () => onEliminar(eq) },
                        ]}
                      >
                        <IconMoreVertical width={16} height={16} />
                      </MenuAcciones>
                    </div>

                    <label className={C.CAMBIAR_ESTADO}>
                      <span>Cambiar estado</span>
                      <select className={C.CAMBIAR_ESTADO_SELECT} value={eq.estado} onChange={(e) => onCambiarEstado(eq, e.target.value)}>
                        {/* Vencido no se elige: depende de la fecha. Solo aparece
                            (sin poder elegirse) para mostrar el estado actual. */}
                        {/* Bloqueos por FECHA (vencidoPorFecha), no por el estado
                            que se muestra: en Mantenimiento con la fecha vencida
                            tampoco se asigna ni pasa a Disponible sin renovar. */}
                        {Object.entries(ESTADOS)
                          .filter(([valor]) => valor !== "vencido" || eq.estado === "vencido")
                          .map(([valor, label]) => (
                            <option
                              key={valor}
                              value={valor}
                              disabled={valor === "vencido" || (valor === "asignado" && (eq.vencidoPorFecha || eq.estado === "debaja"))}
                            >
                              {valor === "disponible" && eq.vencidoPorFecha ? "Disponible (renovar fechas)" : label}
                            </option>
                          ))}
                        {eq.estado === "mantenimiento" && <option value="mantenimiento-comentario">Editar comentario de mantenimiento</option>}
                      </select>
                    </label>
                    </fieldset>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <Lightbox src={fotoMaximizada} alt="Foto del equipo" onClose={() => setFotoMaximizada(null)} />
    </div>
  );
}
