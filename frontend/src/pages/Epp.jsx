import { AppShell } from "../components/layout/AppShell";
import { IconDownload, IconPlus } from "../components/icons/Icons";
import BarraFiltros from "../components/shared/BarraFiltros";
import { PESTANA, PESTANA_ACTIVA, PESTANA_NORMAL, PESTANAS } from "../components/shared/clasesPestanas";
import FichasEntregas from "../components/epp/FichasEntregas";
import ModalEntrega from "../components/epp/ModalEntrega";
import ModalKardex from "../components/epp/ModalKardex";
import { ListaTiposEpp, ModalTipoEpp } from "../components/epp/TiposEpp";
import { BARRA_LISTA, BOTON_ICONO, CONTEO } from "../components/epp/clasesEpp";
import { useEppManager, ESTADO_LABEL_EPP, MOTIVOS_EPP } from "../hooks/useEppManager";
import { useClaveDeEnlace } from "../hooks/useFiltrosEnUrl";
import { useEmpresas } from "../hooks/useEmpresas";
import { opcionesEmpresa } from "../utils/empresas";

const PESTANAS_EPP = [
  { id: "epp", texto: "Por EPP" },
  { id: "trabajadores", texto: "Por trabajador" },
  { id: "tipos", texto: "Tipos de EPP" },
];

// Un enlace que llega estando ya en la página (aviso de la campana,
// «atrás») la vuelve a montar con sus filtros; los cambios de filtro de la
// propia página no (useClaveDeEnlace).
export default function EppConEnlace() {
  const clave = useClaveDeEnlace();
  return <Epp key={clave} />;
}

function Epp() {
  const m = useEppManager();
  const empresas = useEmpresas();
  const enTipos = m.vista === "tipos";
  const n = m.entregas.data.length;

  return (
    <AppShell
      title="Entrega de EPP"
      topbarExtra={
        enTipos ? (
          <button className="btn-primary" onClick={() => m.modalTipo.abrir({ tipo: null })} type="button">
            <IconPlus width={15} height={15} />
            <span className="topbar-accion-texto">Nuevo EPP</span>
          </button>
        ) : (
          <button className="btn-primary" onClick={() => m.modalEntrega.abrir({})} type="button" disabled={m.tipos.data.length === 0}>
            <IconPlus width={15} height={15} />
            <span className="topbar-accion-texto">Nueva entrega</span>
          </button>
        )
      }
    >
      <div className={PESTANAS} role="tablist" aria-label="Entrega de EPP">
        {PESTANAS_EPP.map((p) => (
          <button
            key={p.id}
            id={`tab-epp-${p.id}`}
            role="tab"
            type="button"
            aria-selected={m.vista === p.id}
            aria-controls="panel-epp"
            className={`${PESTANA} ${m.vista === p.id ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
            onClick={() => m.cambiarVista(p.id)}
          >
            {p.texto}
          </button>
        ))}
      </div>

      {!enTipos && (
        <>
          <BarraFiltros
            busqueda={{ id: "buscar-epp", etiqueta: "Buscar trabajador o DNI", placeholder: "Buscar trabajador o DNI...", valor: m.busqueda, onCambio: m.setBusqueda }}
            filtros={[
              { id: "empresa", etiqueta: "Empresa", todos: "Todas las empresas", valor: m.empresa, onCambio: m.setEmpresa, opciones: opcionesEmpresa(empresas) },
              {
                id: "tipo", etiqueta: "EPP", todos: "Todos los EPP", valor: m.tipo, onCambio: m.setTipo,
                opciones: m.tipos.data.map((t) => ({ valor: String(t.id), texto: t.nombre })),
              },
              {
                id: "motivo", etiqueta: "Motivo", todos: "Todos los motivos", valor: m.motivo, onCambio: m.setMotivo,
                opciones: Object.entries(MOTIVOS_EPP).map(([valor, x]) => ({ valor, texto: `${x.letra} · ${x.texto}`, corto: x.texto })),
              },
              {
                id: "estado", etiqueta: "Estado", todos: "Todos los estados", valor: m.estado, onCambio: m.setEstado,
                opciones: Object.entries(ESTADO_LABEL_EPP).map(([valor, texto]) => ({ valor, texto })),
              },
              { id: "desde", tipo: "fecha", etiqueta: "Desde", valor: m.desde, onCambio: m.setDesde, max: m.hasta || undefined },
              { id: "hasta", tipo: "fecha", etiqueta: "Hasta", valor: m.hasta, onCambio: m.setHasta, min: m.desde || undefined },
            ]}
          />
          <div className={BARRA_LISTA}>
            <p className={CONTEO} role="status">
              {m.rangoInvalido
                ? "La fecha «Desde» es posterior a «Hasta»."
                : m.entregas.loading
                  ? " "
                  : `${n} ${n === 1 ? "entrega" : "entregas"}`}
            </p>
            <button
              type="button"
              className={`btn-outline-sm btn-outline-sm--primario ${BOTON_ICONO}`}
              onClick={() => m.modalKardex.abrir({ titulo: "Descargar kardex", tipos: m.tipo ? [Number(m.tipo)] : undefined })}
              disabled={m.tipos.data.length === 0}
            >
              <IconDownload width={14} height={14} /> Descargar kardex
            </button>
          </div>
        </>
      )}

      <div id="panel-epp" role="tabpanel" aria-labelledby={`tab-epp-${m.vista}`}>
        {enTipos ? (
          <ListaTiposEpp
            cargando={m.tipos.loading}
            error={m.tipos.error}
            onReintentar={m.tipos.reload}
            tipos={m.tipos.data}
            onNuevo={() => m.modalTipo.abrir({ tipo: null })}
            onEditar={(t) => m.modalTipo.abrir({ tipo: t })}
            onCambiarActivo={m.cambiarActivoTipo}
            onEliminar={m.eliminarTipo}
          />
        ) : (
          <FichasEntregas
            porTrabajador={m.vista === "trabajadores"}
            cargando={m.entregas.loading}
            error={m.entregas.error}
            onReintentar={m.entregas.reload}
            grupos={m.grupos}
            hayFiltrosActivos={m.hayFiltrosActivos}
            sinTipos={!m.tipos.loading && m.tipos.data.length === 0}
            fichaAbierta={m.fichaAbierta}
            fijarFicha={m.fijarFicha}
            onNueva={(preset) => m.modalEntrega.abrir(preset)}
            onEditar={(entrega) => m.modalEntrega.abrir({ entrega })}
            onEliminar={m.eliminarEntrega}
            onKardex={m.modalKardex.abrir}
          />
        )}
      </div>

      {/* Cada apertura monta el formulario de nuevo (key): arranca con los datos de esa entrega. */}
      {m.modalEntrega.abierto && (
        <ModalEntrega
          key={m.modalEntrega.dato?.entrega?.id ?? "nueva"}
          open
          dato={m.modalEntrega.dato}
          tipos={m.tipos.data}
          personal={m.personal.data}
          empresaFiltro={m.empresa}
          onClose={m.modalEntrega.cerrar}
          onGuardar={m.guardarEntrega}
        />
      )}
      {m.modalKardex.abierto && (
        <ModalKardex
          open
          dato={m.modalKardex.dato}
          tipos={m.tipos.data}
          filtros={{ empresa: m.empresa, motivo: m.motivo, desde: m.desde, hasta: m.hasta }}
          onClose={m.modalKardex.cerrar}
          onDescargar={m.descargarKardex}
        />
      )}
      {m.modalTipo.abierto && (
        <ModalTipoEpp key={m.modalTipo.dato?.tipo?.id ?? "nuevo"} open tipo={m.modalTipo.dato?.tipo} onClose={m.modalTipo.cerrar} onGuardar={m.guardarTipo} />
      )}
    </AppShell>
  );
}
