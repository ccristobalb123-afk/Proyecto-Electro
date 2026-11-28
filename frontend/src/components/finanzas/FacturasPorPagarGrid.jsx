import CampoComprobante from "./CampoComprobante";
import { IconInvoice, IconMoreVertical } from "../icons/Icons";
import MenuAcciones from "../shared/MenuAcciones";
import Esqueleto from "../shared/Esqueleto";
import EstadoVacio from "../shared/EstadoVacio";
import EstadoError from "../shared/EstadoError";
import { totalPagado, estadoPago, montoNetoAPagar } from "../../services/facturasService";
import { soles, formatFecha, ESTADO_PAGO_LABEL } from "./finanzasUtils";
import { CABECERA, CABECERA_TEXTO, CUERPO, DETRACCION, ESTADO_PAGO, ETIQUETA, FECHA, FECHAS, GRILLA, MONTO, MONTO_SALDO, MONTOS, PIE, SUBTITULO, TARJETA, TITULO } from "./clasesFinanzas";
import EtiquetaEmpresa from "../shared/EtiquetaEmpresa";

export default function FacturasPorPagarGrid({ cargando, error, onReintentar, facturas, hayFiltros, onNuevo, onSubirComprobante, estadoComprobante, onRegistrarPago, onEditar, onAnular }) {
  if (cargando) return <Esqueleto forma="tarjetas" cantidad={6} grilla={GRILLA} texto="Cargando facturas…" />;
  if (error) return <EstadoError error={error} onReintentar={onReintentar} />;
  if (facturas.length === 0) {
    return hayFiltros ? (
      <EstadoVacio titulo="No hay facturas por pagar con estos filtros" descripcion="Prueba cambiando la búsqueda o los filtros." />
    ) : (
      <EstadoVacio titulo="No hay facturas por pagar registradas" accionLabel="Nueva factura por pagar" onAccion={onNuevo} />
    );
  }

  return (
    <div className={GRILLA}>
      {facturas.map((f) => {
        const estado = estadoPago(f);
        const saldo = montoNetoAPagar(f) - totalPagado(f.pagos);
        return (
          <div className={TARJETA} key={f.id}>
            <div className={CABECERA}>
              <div className={CABECERA_TEXTO}>
                <div className={TITULO}>{f.proveedor}</div>
                <div className={SUBTITULO}>
                  {f.motivo} · <EtiquetaEmpresa empresa={f.empresa} corto />
                </div>
              </div>
              <span className={ESTADO_PAGO[f.anulada ? "anulada" : estado]}>
                {f.anulada ? "Anulada" : ESTADO_PAGO_LABEL[estado]}
              </span>
            </div>

            <div className={CUERPO}>
              <div className={MONTOS}>
                <div>
                  <span className={ETIQUETA}>Monto total</span>
                  <span className={MONTO}>{soles(f.montoTotal)}</span>
                </div>
                {estado !== "pendiente" && (
                  <div>
                    <span className={ETIQUETA}>Saldo pendiente</span>
                    <span className={MONTO_SALDO}>{soles(saldo)}</span>
                  </div>
                )}
              </div>

              <div className={FECHAS}>
                <div className={FECHA}><span className={ETIQUETA}>Emisión</span><span>{formatFecha(f.fechaEmision)}</span></div>
                <div className={FECHA}><span className={ETIQUETA}>Vencimiento</span><span>{formatFecha(f.fechaVencimiento)}</span></div>
              </div>

              {f.catalogoDetraccion && (
                <span className={DETRACCION}>
                  {f.catalogoDetraccion.codigo} · {f.catalogoDetraccion.descripcion} — {soles(f.montoDetraccion)}
                </span>
              )}

              <CampoComprobante item={f} estado={estadoComprobante?.(f.id)} onSubir={onSubirComprobante} />
            </div>

            {/* La acción principal a la vista («Registrar pago» o, si ya está
                pagada, «Editar»); lo demás en «⋮»: «Anular» al final, en
                rojo, con confirmación. Anulada: sin acciones. */}
            {!f.anulada && (
              <div className={PIE}>
                {estado !== "pagado" ? (
                  <button className="btn-outline-sm" type="button" onClick={() => onRegistrarPago("facturaPagar", f)}>
                    Registrar pago
                  </button>
                ) : (
                  <button className="btn-outline-sm" type="button" onClick={() => onEditar(f)}>Editar</button>
                )}
                <MenuAcciones
                  claseBoton="icon-btn ml-auto"
                  etiqueta={`Más acciones: factura por pagar a ${f.proveedor}`}
                  titulo="Más acciones"
                  opciones={[
                    estado !== "pagado" && { texto: "Editar", onSelect: () => onEditar(f) },
                    { texto: "Anular", icono: IconInvoice, peligro: true, onSelect: () => onAnular(f) },
                  ]}
                >
                  <IconMoreVertical width={16} height={16} />
                </MenuAcciones>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
