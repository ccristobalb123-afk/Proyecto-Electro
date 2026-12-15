import { colorEmpresa, nombreEmpresa } from "../../utils/empresas";
import { useEmpresas } from "../../hooks/useEmpresas";

// Etiqueta de empresa de tarjetas, filas y formularios. El color lo asigna
// utils/empresas.js (uno por empresa, de una paleta, en orden de alta); la
// forma es la de .co-badge (badges.css). `corto`: "Corevex" en vez de
// "CorevexSAC". `className`: ajustes de quien la usa (ej. mayúsculas en
// Vehículos). Se repinta sola si la empresa cambia de nombre.
export default function EtiquetaEmpresa({ empresa, corto = false, className = "" }) {
  const lista = useEmpresas();
  return <span className={`co-badge ${colorEmpresa(empresa, lista)}${className ? ` ${className}` : ""}`}>{nombreEmpresa(empresa, { corto, lista })}</span>;
}
