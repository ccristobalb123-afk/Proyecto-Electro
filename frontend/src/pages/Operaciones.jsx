import { useState } from "react";
import { AppShell } from "../components/layout/AppShell";
import { IconChevronDown, IconPlus } from "../components/icons/Icons";
import { ESTADOS_EQUIPO } from "../services/equiposService";
import { TIPOS_UNIDAD } from "../services/vehiculosService";
import { useOperacionesManager } from "../hooks/useOperacionesManager";
import EquiposGrid from "../components/operaciones/EquiposGrid";
import VehiculosGrid from "../components/operaciones/VehiculosGrid";
import ModalNuevoEquipo from "../components/operaciones/ModalNuevoEquipo";
import ModalEditarEquipo from "../components/operaciones/ModalEditarEquipo";
import ModalNuevoVehiculo from "../components/operaciones/ModalNuevoVehiculo";
import ModalEditarVehiculo from "../components/operaciones/ModalEditarVehiculo";
import ModalHistorialOperaciones from "../components/operaciones/ModalHistorialOperaciones";
import ModalInspeccion from "../components/operaciones/ModalInspeccion";
import ModalBaja from "../components/operaciones/ModalBaja";
import ModalAsignarEquipo from "../components/operaciones/ModalAsignarEquipo";
import ModalMantenimiento from "../components/operaciones/ModalMantenimiento";
import ModalEditarFotosEquipo from "../components/operaciones/ModalEditarFotosEquipo";
import ModalDocumentos from "../components/operaciones/ModalDocumentos";
import ModalTiposEquipo from "../components/operaciones/ModalTiposEquipo";
import AsignacionesPanel from "../components/operaciones/AsignacionesPanel";
import "../components/operaciones/EquiposCards.css";
import { PESTANA, PESTANA_ACTIVA, PESTANA_NORMAL, PESTANAS } from "../components/shared/clasesPestanas";
import BarraFiltros from "../components/shared/BarraFiltros";
import { opcionesEmpresa } from "../utils/empresas";
import { useEmpresas } from "../hooks/useEmpresas";
import MenuAcciones from "../components/shared/MenuAcciones";
import { useClaveDeEnlace } from "../hooks/useFiltrosEnUrl";

// Si llega un enlace con otros parámetros estando ya en esta página (un
// aviso de la campana, el buscador global, «atrás»), se vuelve a montar
// para abrir la pestaña y los filtros del enlace. Los cambios de filtro de
// la propia página (que también van a la URL) no la vuelven a montar.
export default function OperacionesConEnlace() {
  const clave = useClaveDeEnlace();
  return <Operaciones key={clave} />;
}

function Operaciones() {
  const o = useOperacionesManager();
  const empresas = useEmpresas();
  const [tiposAbierto, setTiposAbierto] = useState(false);
  const panelLabel = { equipos: "tab-equipos", vehiculos: "tab-vehiculos", asignaciones: "tab-asignaciones" }[o.tab];

  return (
    <AppShell
      title="Operaciones"
      topbarExtra={
        // En Equipos, el «+» es un menú: «Nuevo equipo» y «Tipos de equipo»
        // (antes un botón con una fila entera para él sobre las tarjetas).
        // Los mismos permisos de antes: lo ve quien entra a Operaciones; lo
        // que cada uno puede hacer en Tipos de equipo lo decide ese modal.
        o.tab === "equipos" ? (
          <MenuAcciones
            claseBoton="btn-primary"
            etiqueta="Nuevo equipo o tipos de equipo"
            opciones={[
              { texto: "Nuevo equipo", icono: IconPlus, onSelect: o.openNuevo },
              { texto: "Tipos de equipo", descripcion: "Crear o gestionar los tipos", onSelect: () => setTiposAbierto(true) },
            ]}
          >
            <IconPlus width={15} height={15} />
            <span className="topbar-accion-texto inline-flex items-center gap-1.5">
              Nuevo
              <IconChevronDown width={14} height={14} />
            </span>
          </MenuAcciones>
        ) : (
          o.tab === "vehiculos" && (
            <button className="btn-primary" onClick={o.openNuevo} type="button">
              <IconPlus width={15} height={15} />
              <span className="topbar-accion-texto">Nuevo vehículo</span>
            </button>
          )
        )
      }
    >
      <div className={PESTANAS} role="tablist" aria-label="Equipos, vehículos o asignaciones">
        <button
          id="tab-equipos"
          role="tab"
          aria-selected={o.tab === "equipos"}
          aria-controls="panel-operaciones"
          className={`${PESTANA} ${o.tab === "equipos" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => o.cambiarTab("equipos")}
        >
          Equipos
        </button>
        <button
          id="tab-vehiculos"
          role="tab"
          aria-selected={o.tab === "vehiculos"}
          aria-controls="panel-operaciones"
          className={`${PESTANA} ${o.tab === "vehiculos" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => o.cambiarTab("vehiculos")}
        >
          Vehículos
        </button>
        <button
          id="tab-asignaciones"
          role="tab"
          aria-selected={o.tab === "asignaciones"}
          aria-controls="panel-operaciones"
          className={`${PESTANA} ${o.tab === "asignaciones" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => o.cambiarTab("asignaciones")}
        >
          Asignaciones
        </button>
      </div>

      <BarraFiltros
        busqueda={{
          id: "buscar-operaciones",
          etiqueta: { equipos: "Buscar código, serial, tipo, placa o persona", vehiculos: "Buscar placa", asignaciones: "Buscar persona o placa" }[o.tab],
          placeholder: { equipos: "Buscar código, serial, tipo, placa o persona...", vehiculos: "Buscar placa...", asignaciones: "Buscar persona, DNI o placa..." }[o.tab],
          valor: o.busqueda,
          onCambio: o.setBusqueda,
        }}
        filtros={[
          o.tab !== "asignaciones" && {
            id: "empresa", etiqueta: "Empresa", todos: "Todas las empresas", valor: o.filtroEmpresa, onCambio: o.setFiltroEmpresa,
            opciones: opcionesEmpresa(empresas),
          },
          o.tab === "asignaciones" && {
            id: "destino", etiqueta: "Personas o camiones", todos: "Personas y camiones", valor: o.filtroDestinatario, onCambio: o.setFiltroDestinatario,
            opciones: [{ valor: "persona", texto: "Solo personas" }, { valor: "camion", texto: "Solo camiones" }],
          },
          o.tab === "equipos" && {
            id: "tipo", etiqueta: "Tipo de equipo", todos: "Todos los tipos", valor: o.filtroCategoria, onCambio: o.setFiltroCategoria,
            opciones: o.tipos.map((t) => ({ valor: t.nombre, texto: t.nombre })),
          },
          o.tab === "equipos" && {
            id: "estado", etiqueta: "Estado", todos: "Todos los estados", valor: o.filtroEstadoEquipo, onCambio: o.setFiltroEstadoEquipo,
            opciones: Object.entries(ESTADOS_EQUIPO).map(([valor, texto]) => ({ valor, texto })),
          },
          o.tab === "vehiculos" && {
            id: "unidad", etiqueta: "Tipo de unidad", todos: "Todos los tipos", valor: o.filtroTipoUnidad, onCambio: o.setFiltroTipoUnidad,
            opciones: TIPOS_UNIDAD.map((t) => ({ valor: t, texto: t })),
          },
        ].filter(Boolean)}
      />

      <div id="panel-operaciones" role="tabpanel" aria-labelledby={panelLabel}>
        {o.tab === "asignaciones" ? (
          <AsignacionesPanel
            cargando={o.cargandoAsignaciones}
            error={o.errorAsignaciones}
            onReintentar={o.recargarAsignaciones}
            grupos={o.asignacionesFiltradas}
            hayFiltrosActivos={o.hayFiltrosAsignaciones}
          />
        ) : o.tab === "equipos" ? (
          <EquiposGrid
            cargando={o.cargandoEquipos}
            error={o.errorEquipos}
            onReintentar={o.recargarEquipos}
            equiposPorCategoria={o.equiposPorCategoria}
            tipos={o.tipos}
            hayFiltrosActivos={o.hayFiltrosEquipos}
            onNuevo={o.openNuevo}
            onInspeccionar={o.abrirInspeccion}
            onDevolver={o.handleDevolver}
            onRenovar={o.abrirRenovar}
            onReasignar={o.abrirReasignar}
            onVerHistorial={o.modalHistorial.abrir}
            onDarBaja={o.abrirBaja}
            onCambiarEstado={o.handleCambiarEstado}
            onEditarFotos={o.abrirEditarFotos}
            onEditar={o.abrirEditarEquipo}
            onEliminar={o.handleEliminarEquipo}
            equipoOcupado={o.equipoOcupado}
          />
        ) : (
          <VehiculosGrid
            cargando={o.cargandoVehiculos}
            error={o.errorVehiculos}
            onReintentar={o.recargarVehiculos}
            vehiculos={o.vehiculos}
            hayFiltrosActivos={o.hayFiltrosVehiculos}
            onNuevo={o.openNuevo}
            onAbrirDocumentos={o.modalDocs.abrir}
            onVerHistorial={o.modalHistorial.abrir}
            onEditar={o.abrirEditarVehiculo}
            onEliminar={o.handleEliminarVehiculo}
          />
        )}
      </div>

      <ModalNuevoEquipo
        open={o.modalNuevo.abierto && o.tab === "equipos"}
        onClose={o.modalNuevo.cerrar}
        fEquipo={o.fEquipo}
        setFEquipo={o.setFEquipo}
        onSubmit={o.handleGuardarEquipo}
        tipos={o.tipos.filter((t) => t.activo && !t.antigua)}
        error={o.errorEquipo}
        guardando={o.guardando}
        textoGuardando={o.textoGuardando("Registrando…")}
      />

      <ModalNuevoVehiculo
        open={o.modalNuevo.abierto && o.tab === "vehiculos"}
        onClose={o.modalNuevo.cerrar}
        fVehiculo={o.fVehiculo}
        setFVehiculo={o.setFVehiculo}
        onSubmit={o.handleGuardarVehiculo}
        error={o.errorVehiculo}
        erroresDocumentos={o.erroresDocumentos}
        guardando={o.guardando}
        textoGuardando={o.textoGuardando("Registrando…")}
      />

      <ModalEditarEquipo
        open={o.modalEditarEquipo.abierto}
        onClose={o.modalEditarEquipo.cerrar}
        equipo={o.modalEditarEquipo.dato}
        fEquipo={o.fEquipoEditar}
        setFEquipo={o.setFEquipoEditar}
        tipos={o.tipos}
        onSubmit={o.handleGuardarEdicionEquipo}
        error={o.errorEditarEquipo}
        guardando={o.guardando}
        textoGuardando={o.textoGuardando("Guardando…")}
      />

      <ModalEditarVehiculo
        open={o.modalEditarVehiculo.abierto}
        onClose={o.modalEditarVehiculo.cerrar}
        fVehiculo={o.fVehiculoEditar}
        setFVehiculo={o.setFVehiculoEditar}
        onSubmit={o.handleGuardarEdicionVehiculo}
        error={o.errorEditarVehiculo}
        erroresDocumentos={o.erroresDocumentos}
        tipoUnidad={o.modalEditarVehiculo.dato?.tipoUnidad}
        guardando={o.guardando}
        textoGuardando={o.textoGuardando("Guardando…")}
      />

      <ModalHistorialOperaciones
        open={o.modalHistorial.abierto}
        seleccionado={o.modalHistorial.dato}
        cargando={o.cargandoHistorial}
        error={o.errorHistorial}
        onReintentar={o.reintentarHistorial}
        items={o.historialItems}
        asignaciones={o.historialAsignaciones}
        onClose={o.modalHistorial.cerrar}
      />

      <ModalInspeccion
        open={o.modalInspeccion.abierto}
        equipo={o.modalInspeccion.dato}
        contexto={o.contextoInspeccion}
        fInspeccion={o.fInspeccion}
        setFInspeccion={o.setFInspeccion}
        vigenciaMeses={o.vigenciaDe(o.modalInspeccion.dato?.categoria)}
        onClose={o.modalInspeccion.cerrar}
        onSubmit={o.handleGuardarInspeccion}
        guardando={o.guardando}
        errorServidor={o.errorAccion}
      />

      <ModalBaja
        open={o.modalBaja.abierto}
        equipo={o.modalBaja.dato}
        motivo={o.motivoBaja}
        setMotivo={o.setMotivoBaja}
        error={o.errorMotivo}
        onClose={o.modalBaja.cerrar}
        onConfirmar={o.handleConfirmarBaja}
        guardando={o.guardando}
        errorServidor={o.errorAccion}
      />

      <ModalAsignarEquipo
        open={o.modalAsignar.abierto}
        equipo={o.modalAsignar.dato}
        destinatarios={o.destinatarios}
        cargando={o.cargandoDestinatarios}
        errorCarga={o.errorDestinatarios}
        onReintentar={o.cargarDestinatarios}
        destinoId={o.destinoId}
        setDestinoId={o.setDestinoId}
        error={o.errorAsignar}
        onClose={o.modalAsignar.cerrar}
        onConfirmar={o.handleConfirmarAsignar}
        guardando={o.guardando}
        errorServidor={o.errorAccion}
      />

      <ModalMantenimiento
        open={o.modalMantenimiento.abierto}
        equipo={o.modalMantenimiento.dato}
        comentario={o.comentarioMantenimiento}
        setComentario={o.setComentarioMantenimiento}
        error={o.errorMantenimiento}
        onClose={o.modalMantenimiento.cerrar}
        onConfirmar={o.handleConfirmarMantenimiento}
        guardando={o.guardando}
        errorServidor={o.errorAccion}
      />

      <ModalEditarFotosEquipo
        open={o.modalFotos.abierto}
        equipo={o.modalFotos.dato}
        fotos={o.fotosEditando}
        setFotos={o.setFotosEditando}
        onClose={o.modalFotos.cerrar}
        onGuardar={o.handleGuardarFotos}
        guardando={o.guardando}
        errorServidor={o.errorAccion}
      />

      {tiposAbierto && (
        <ModalTiposEquipo
          open
          onClose={() => setTiposAbierto(false)}
          onCambio={() => {
            o.recargarTipos();
            o.recargarEquipos();
          }}
        />
      )}

      <ModalDocumentos
        open={o.modalDocs.abierto}
        vehiculo={o.modalDocs.dato}
        onClose={o.modalDocs.cerrar}
        onSubirArchivo={o.handleSubirDocumento}
        estadoDocumento={o.estadoDocumento}
        onEditarDocumentos={(v) => {
          o.modalDocs.cerrar();
          o.abrirEditarVehiculo(v);
        }}
      />
    </AppShell>
  );
}
