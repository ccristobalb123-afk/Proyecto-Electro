import { AppShell } from "../components/layout/AppShell";
import { Modal } from "../components/shared/Modal";
import { IconPlus } from "../components/icons/Icons";
import { useRrhhManager, ESTADO_LABEL_RRHH as ESTADO_LABEL } from "../hooks/useRrhhManager";
import { BotonVerArchivo } from "../components/shared/VisorArchivo";
import TablaRrhh from "../components/rrhh/TablaRrhh";
import CursosPorPersona from "../components/rrhh/CursosPorPersona";
import ModalNuevoContrato from "../components/rrhh/ModalNuevoContrato";
import ModalNuevoCurso from "../components/rrhh/ModalNuevoCurso";
import "./Rrhh.css";
import { PESTANA, PESTANA_ACTIVA, PESTANA_NORMAL, PESTANAS } from "../components/shared/clasesPestanas";
import { ETIQUETA_TARJETA } from "../components/shared/clasesTarjeta";

// Detalle de un contrato o curso: datos en 2 columnas.
const DETALLE = "mt-1 grid grid-cols-[repeat(2,1fr)] gap-x-[18px] gap-y-3.5";
const DETALLE_DATO = "flex flex-col gap-[3px]";
const DETALLE_VALOR = "m-0 text-[13.5px] font-semibold text-text";
import BarraFiltros from "../components/shared/BarraFiltros";
import { nombreEmpresa, opcionesEmpresa } from "../utils/empresas";
import { useEmpresas } from "../hooks/useEmpresas";
import { useClaveDeEnlace } from "../hooks/useFiltrosEnUrl";

// Si llega un enlace con otros parámetros estando ya en esta página (un
// aviso de la campana, el buscador global, «atrás»), se vuelve a montar
// para abrir la pestaña y los filtros del enlace. Los cambios de filtro de
// la propia página (que también van a la URL) no la vuelven a montar.
export default function RrhhConEnlace() {
  const clave = useClaveDeEnlace();
  return <Rrhh key={clave} />;
}

function Rrhh() {
  const r = useRrhhManager();
  const empresas = useEmpresas();

  return (
    <AppShell
      title="RRHH"
      topbarExtra={
        <button className="btn-primary" onClick={r.openModal} type="button">
          <IconPlus width={15} height={15} />
          <span className="topbar-accion-texto">{r.tab === "contratos" ? "Nuevo contrato" : "Nuevo registro"}</span>
        </button>
      }
    >
      <div className={PESTANAS} role="tablist" aria-label="Módulo de RRHH">
        <button
          id="tab-contratos"
          role="tab"
          aria-selected={r.tab === "contratos"}
          aria-controls="panel-rrhh"
          className={`${PESTANA} ${r.tab === "contratos" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => r.cambiarTab("contratos")}
        >
          Contratos
        </button>
        <button
          id="tab-cursos"
          role="tab"
          aria-selected={r.tab === "cursos"}
          aria-controls="panel-rrhh"
          className={`${PESTANA} ${r.tab === "cursos" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => r.cambiarTab("cursos")}
        >
          Cursos / EMO
        </button>
      </div>

      <BarraFiltros
        busqueda={{
          id: "buscar-rrhh",
          etiqueta: r.tab === "cursos" ? "Buscar trabajador o curso" : "Buscar trabajador",
          placeholder: r.tab === "cursos" ? "Buscar trabajador, código o curso..." : "Buscar trabajador...",
          valor: r.busqueda,
          onCambio: r.setBusqueda,
        }}
        filtros={[
          {
            id: "empresa", etiqueta: "Empresa", todos: "Todas las empresas", valor: r.filtroEmpresa, onCambio: r.setFiltroEmpresa,
            opciones: opcionesEmpresa(empresas),
          },
          {
            id: "estado", etiqueta: "Estado", todos: "Todos los estados", valor: r.filtroEstado, onCambio: r.setFiltroEstado,
            opciones: Object.entries(ESTADO_LABEL).map(([valor, texto]) => ({ valor, texto })),
          },
        ]}
      />

      <div id="panel-rrhh" role="tabpanel" aria-labelledby={r.tab === "contratos" ? "tab-contratos" : "tab-cursos"}>
        {r.tab === "cursos" ? (
          <CursosPorPersona
            cargando={r.cargando}
            error={r.error}
            onReintentar={r.reload}
            grupos={r.gruposCursos}
            hayFiltrosActivos={r.hayFiltrosActivos}
            estadoLabel={ESTADO_LABEL}
            fichaAbierta={r.fichaAbierta}
            fijarFicha={r.fijarFicha}
            onNuevo={r.openModal}
            onAgregar={r.abrirCursoEnFicha}
            onEditar={r.abrirEditar}
            onVerDetalle={r.modalDetalle.abrir}
            onEliminar={r.handleEliminar}
            onAdjuntarArchivo={r.handleAdjuntarArchivo}
            estadoAdjunto={r.estadoAdjunto}
          />
        ) : (
        <TablaRrhh
          cargando={r.cargando}
          error={r.error}
          onReintentar={r.reload}
          items={r.listaFiltrada}
          tab={r.tab}
          estadoLabel={ESTADO_LABEL}
          hayFiltrosActivos={r.hayFiltrosActivos}
          onNuevo={r.openModal}
          onVerDetalle={r.modalDetalle.abrir}
          onEditar={r.abrirEditar}
          onEliminar={r.handleEliminar}
          onAdjuntarArchivo={r.handleAdjuntarArchivo}
          estadoAdjunto={r.estadoAdjunto}
        />
        )}
      </div>

      <ModalNuevoContrato
        open={r.modalOpen && r.tab === "contratos"}
        onClose={r.cerrarModal}
        fContrato={r.fContrato}
        setFContrato={r.setFContrato}
        error={r.errorContrato}
        onArchivoChange={r.handleArchivoChange}
        onSubmit={r.handleGuardarContrato}
        editando={!!r.idEditando}
        guardando={r.guardando}
        textoGuardando={r.textoGuardando}
      />

      <ModalNuevoCurso
        open={r.modalOpen && r.tab === "cursos"}
        onClose={r.cerrarModal}
        fCurso={r.fCurso}
        setFCurso={r.setFCurso}
        error={r.errorCurso}
        onArchivoChange={r.handleArchivoCursoChange}
        onSubmit={r.handleGuardarCurso}
        trabajadoresRegistrados={r.trabajadoresRegistrados}
        editando={!!r.idEditando}
        faltantes={r.faltantesCurso}
        persona={r.personaCurso}
        aviso={r.avisoGuardadoCurso}
        guardando={r.guardando}
        textoGuardando={r.textoGuardando}
      />

      {/* ===== Modal: Ver detalle (contrato o curso) ===== */}
      <Modal
        open={r.modalDetalle.abierto}
        title={r.tab === "contratos" ? "Detalle del contrato" : "Detalle del registro"}
        subtitle={r.modalDetalle.dato?.trabajador}
        onClose={r.modalDetalle.cerrar}
      >
        {r.modalDetalle.dato && (
          <div className={DETALLE}>
            <div className={DETALLE_DATO}>
              <span className={ETIQUETA_TARJETA}>Empresa</span>
              <p className={DETALLE_VALOR}>{nombreEmpresa(r.modalDetalle.dato.empresa, { lista: empresas })}</p>
            </div>
            <div className={DETALLE_DATO}>
              <span className={ETIQUETA_TARJETA}>Tipo</span>
              <p className={DETALLE_VALOR}>{r.modalDetalle.dato.tipo}</p>
            </div>
            {r.tab === "cursos" && r.modalDetalle.dato.tipo === "Curso" && (
              <>
                <div className={DETALLE_DATO}>
                  <span className={ETIQUETA_TARJETA}>Curso</span>
                  <p className={DETALLE_VALOR}>{r.modalDetalle.dato.nombreCurso || "—"}</p>
                </div>
                <div className={DETALLE_DATO}>
                  <span className={ETIQUETA_TARJETA}>Código</span>
                  <p className={DETALLE_VALOR}>{r.modalDetalle.dato.codigoCurso || "—"}</p>
                </div>
              </>
            )}
            {r.tab === "cursos" && (
              <div className={DETALLE_DATO}>
                <span className={ETIQUETA_TARJETA}>Inicio</span>
                <p className={DETALLE_VALOR}>{r.modalDetalle.dato.inicio}</p>
              </div>
            )}
            <div className={DETALLE_DATO}>
              <span className={ETIQUETA_TARJETA}>Vence</span>
              <p className={DETALLE_VALOR}>{r.modalDetalle.dato.vence}</p>
            </div>
            <div className={DETALLE_DATO}>
              <span className={ETIQUETA_TARJETA}>Estado</span>
              <p className={DETALLE_VALOR}>{ESTADO_LABEL[r.modalDetalle.dato.estado]}</p>
            </div>
            <div className={DETALLE_DATO}>
              <span className={ETIQUETA_TARJETA}>Documento</span>
              <p className={DETALLE_VALOR}>
                {r.modalDetalle.dato.archivo ? (
                  <BotonVerArchivo url={r.modalDetalle.dato.archivoUrl} nombre={r.modalDetalle.dato.archivoNombre} />
                ) : r.tab === "cursos" ? (
                  "Sin documento"
                ) : (
                  "Sin adjuntar"
                )}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
