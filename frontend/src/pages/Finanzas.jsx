import { AppShell } from "../components/layout/AppShell";
import { IconPlus } from "../components/icons/Icons";
import { useFinanzasManager, ESTADO_AGRUPADO } from "../hooks/useFinanzasManager";
import FacturasGrid from "../components/finanzas/FacturasGrid";
import FacturasPorPagarGrid from "../components/finanzas/FacturasPorPagarGrid";
import GastosGrid from "../components/finanzas/GastosGrid";
import ModalNuevaFactura from "../components/finanzas/ModalNuevaFactura";
import ModalNuevaFacturaPagar from "../components/finanzas/ModalNuevaFacturaPagar";
import ModalNuevoGasto from "../components/finanzas/ModalNuevoGasto";
import ModalCategoriasGasto from "../components/finanzas/ModalCategoriasGasto";
import ModalRegistrarPago from "../components/finanzas/ModalRegistrarPago";
import { PESTANA, PESTANA_ACTIVA, PESTANA_NORMAL, PESTANAS } from "../components/shared/clasesPestanas";
import BarraFiltros from "../components/shared/BarraFiltros";
import { useClaveDeEnlace } from "../hooks/useFiltrosEnUrl";
import { useAuth } from "../context/AuthContext";
import { opcionesEmpresa } from "../utils/empresas";
import { useEmpresas } from "../hooks/useEmpresas";

// Si llega un enlace con otros parámetros estando ya en esta página (un
// aviso de la campana, el Dashboard, «atrás»), se vuelve a montar para
// abrir la pestaña y los filtros del enlace. Los cambios de filtro de la
// propia página (que también van a la URL) no la vuelven a montar.
export default function FinanzasConEnlace() {
  const clave = useClaveDeEnlace();
  return <Finanzas key={clave} />;
}

const ESTADOS_PAGO = [
  { valor: "pendiente", texto: "Pendiente" },
  { valor: "parcial", texto: "Pago parcial" },
  { valor: "pagado", texto: "Pagado" },
];
const TEXTO_AGRUPADO = { facturas: "Por cobrar", facturasPagar: "Por pagar" };
const TIPOS_COMPROBANTE = [
  { valor: "boleta", texto: "Boleta" },
  { valor: "factura", texto: "Factura" },
  { valor: "sin", texto: "Sin tipo (faltan datos)" },
];
const BUSQUEDA = {
  facturas: { etiqueta: "Buscar cliente", placeholder: "Buscar cliente..." },
  facturasPagar: { etiqueta: "Buscar proveedor", placeholder: "Buscar proveedor..." },
  gastos: { etiqueta: "Buscar categoría", placeholder: "Buscar categoría..." },
};

// Los selectores de cada pestaña: Empresa en todas; Estado (con «Por
// cobrar» / «Por pagar» = pendiente o pago parcial) en las de facturas;
// Tipo de comprobante en Gastos.
function filtrosDeLaPestana(f, empresas) {
  const empresa = {
    id: "empresa", etiqueta: "Empresa", todos: "Todas las empresas", valor: f.filtroEmpresa, onCambio: f.setFiltroEmpresa, opciones: opcionesEmpresa(empresas),
  };
  if (f.tab === "gastos") {
    return [
      empresa,
      { id: "tipo", etiqueta: "Comprobante", todos: "Boletas y facturas", valor: f.filtroTipo, onCambio: f.setFiltroTipo, opciones: TIPOS_COMPROBANTE },
    ];
  }
  return [
    empresa,
    {
      id: "estado", etiqueta: "Estado", todos: "Todos los estados", valor: f.filtroEstado, onCambio: f.setFiltroEstado,
      opciones: [{ valor: ESTADO_AGRUPADO[f.tab], texto: `${TEXTO_AGRUPADO[f.tab]} (pendiente o parcial)`, corto: TEXTO_AGRUPADO[f.tab] }, ...ESTADOS_PAGO],
    },
  ];
}

function Finanzas() {
  const f = useFinanzasManager();
  const { usuario } = useAuth();
  const empresas = useEmpresas();

  return (
    <AppShell
      title="Finanzas"
      topbarExtra={
        <button className="btn-primary" onClick={f.abrirNuevo} type="button">
          <IconPlus width={15} height={15} />
          <span className="topbar-accion-texto">{f.tituloNuevo}</span>
        </button>
      }
    >
      <div className={PESTANAS} role="tablist" aria-label="Facturas, facturas por pagar o gastos">
        <button
          id="tab-facturas"
          role="tab"
          aria-selected={f.tab === "facturas"}
          aria-controls="panel-finanzas"
          className={`${PESTANA} ${f.tab === "facturas" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => f.cambiarTab("facturas")}
        >
          Facturas
        </button>
        <button
          id="tab-facturasPagar"
          role="tab"
          aria-selected={f.tab === "facturasPagar"}
          aria-controls="panel-finanzas"
          className={`${PESTANA} ${f.tab === "facturasPagar" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => f.cambiarTab("facturasPagar")}
        >
          Facturas por pagar
        </button>
        <button
          id="tab-gastos"
          role="tab"
          aria-selected={f.tab === "gastos"}
          aria-controls="panel-finanzas"
          className={`${PESTANA} ${f.tab === "gastos" ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
          onClick={() => f.cambiarTab("gastos")}
        >
          Gastos
        </button>
      </div>

      <BarraFiltros
        busqueda={{ id: "buscar-finanzas", ...BUSQUEDA[f.tab], valor: f.busqueda, onCambio: f.setBusqueda }}
        filtros={filtrosDeLaPestana(f, empresas)}
      />

      <div id="panel-finanzas" role="tabpanel" aria-labelledby={`tab-${f.tab}`}>
        {f.tab === "facturas" && (
          <FacturasGrid
            cargando={f.cargando}
            error={f.error}
            onReintentar={f.reload}
            facturas={f.facturas}
            hayFiltros={f.hayFiltros}
            onNuevo={f.abrirNuevo}
            onSubirComprobante={f.marcarComprobanteSubido}
            estadoComprobante={f.estadoComprobante}
            onRegistrarPago={f.abrirRegistrarPago}
            onEditar={f.abrirEditarFactura}
            onAnular={f.handleAnularFactura}
          />
        )}

        {f.tab === "facturasPagar" && (
          <FacturasPorPagarGrid
            cargando={f.cargando}
            error={f.error}
            onReintentar={f.reload}
            facturas={f.facturasPagar}
            hayFiltros={f.hayFiltros}
            onNuevo={f.abrirNuevo}
            onSubirComprobante={f.marcarComprobanteSubido}
            estadoComprobante={f.estadoComprobante}
            onRegistrarPago={f.abrirRegistrarPago}
            onEditar={f.abrirEditarFacturaPagar}
            onAnular={f.handleAnularFacturaPagar}
          />
        )}

        {f.tab === "gastos" && (
          <GastosGrid
            cargando={f.cargando}
            error={f.error}
            onReintentar={f.reload}
            gastos={f.gastos}
            hayFiltros={f.hayFiltros}
            onNuevo={f.abrirNuevo}
            onEditar={f.abrirEditarGasto}
            onEliminar={usuario?.esSuperAdmin ? f.handleEliminarGasto : null}
          />
        )}
      </div>

      <ModalNuevaFactura
        open={f.modalNuevo && f.tab === "facturas"}
        onClose={f.cerrarModalNuevo}
        fFactura={f.fFactura}
        setFFactura={f.setFFactura}
        onSubmit={f.handleGuardarFactura}
        editando={!!f.idEditando}
        error={f.errorFormulario}
        catalogoDetraccion={f.catalogoDetraccion}
        guardando={f.guardando}
        textoGuardando={f.textoGuardando}
      />

      <ModalNuevaFacturaPagar
        open={f.modalNuevo && f.tab === "facturasPagar"}
        onClose={f.cerrarModalNuevo}
        fFacturaPagar={f.fFacturaPagar}
        setFFacturaPagar={f.setFFacturaPagar}
        onSubmit={f.handleGuardarFacturaPagar}
        editando={!!f.idEditando}
        error={f.errorFormulario}
        catalogoDetraccion={f.catalogoDetraccion}
        guardando={f.guardando}
        textoGuardando={f.textoGuardando}
      />

      <ModalNuevoGasto
        open={f.modalNuevo && f.tab === "gastos"}
        onClose={f.cerrarModalNuevo}
        fGasto={f.fGasto}
        setFGasto={f.setFGasto}
        onElegirArchivo={f.elegirArchivoGasto}
        faltantes={f.faltantesGasto}
        onSubmit={f.handleGuardarGasto}
        editando={!!f.idEditando}
        categoriasGasto={f.categoriasGasto}
        nuevaCategoriaGasto={f.nuevaCategoriaGasto}
        setNuevaCategoriaGasto={f.setNuevaCategoriaGasto}
        nombreNuevaCategoriaGasto={f.nombreNuevaCategoriaGasto}
        setNombreNuevaCategoriaGasto={f.setNombreNuevaCategoriaGasto}
        errorCategoriaGasto={f.errorCategoriaGasto}
        onAgregarCategoriaGasto={f.handleAgregarCategoriaGasto}
        onAbrirGestionCategorias={() => f.setModalCategoriasGasto(true)}
        error={f.errorFormulario}
        guardando={f.guardando}
        textoGuardando={f.textoGuardando}
        creandoCategoria={f.creandoCategoria}
      />

      <ModalCategoriasGasto
        open={f.modalCategoriasGasto}
        onClose={() => f.setModalCategoriasGasto(false)}
        categorias={f.categoriasGasto}
        onRenombrar={f.handleRenombrarCategoriaGasto}
        onEliminar={f.handleEliminarCategoriaGasto}
      />

      <ModalRegistrarPago
        open={!!f.modalPago}
        pago={f.modalPago}
        montoPago={f.montoPago}
        setMontoPago={f.cambiarMontoPago}
        errorPago={f.errorPago}
        onClose={() => f.setModalPago(null)}
        onConfirmar={f.handleConfirmarPago}
        registrando={f.registrandoPago}
      />
    </AppShell>
  );
}
