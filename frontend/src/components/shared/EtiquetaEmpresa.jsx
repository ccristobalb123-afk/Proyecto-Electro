import { colorEmpresa, nombreEmpresa } from "../../utils/empresas";

// Etiqueta de empresa de tarjetas, filas y formularios. El color lo asigna
// utils/empresas.js (uno por empresa, de una paleta); la forma es la de
// .co-badge (badges.css). `corto`: "Corevex" en vez de "CorevexSAC".
// `className`: ajustes de quien la usa (ej. mayúsculas en Vehículos).
export default function EtiquetaEmpresa({ empresa, corto = false, className = "" }) {
  return <span className={`co-badge ${colorEmpresa(empresa)}${className ? ` ${className}` : ""}`}>{nombreEmpresa(empresa, { corto })}</span>;
}
