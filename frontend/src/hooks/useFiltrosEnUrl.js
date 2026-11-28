import { useEffect, useState } from "react";
import { useLocation, useNavigationType, useSearchParams } from "react-router-dom";

// Marca en el estado de la navegación: "esta URL la escribió la propia
// página al cambiar un filtro" (no es un enlace que llega de afuera).
const PROPIO = "filtrosDeLaPagina";

/**
 * Refleja los filtros de un listado en la URL (?tab=…&empresa=…&estado=…),
 * para poder enlazar a un listado ya filtrado (el Dashboard lo hace) y
 * para que se conserven al recargar o al volver atrás.
 *
 * Reemplaza la entrada del historial (no agrega una por cada filtro): el
 * botón «atrás» sigue llevando a la pantalla anterior, y al volver a esta
 * los filtros siguen ahí. Los valores vacíos no se escriben.
 *
 * La página lee la URL una sola vez, al montarse (estado inicial de sus
 * filtros); después manda su estado y la URL lo sigue.
 *
 * @param {Record<string, string>} valores  en el orden en que se escriben
 */
export function useFiltrosEnUrl(valores) {
  const [searchParams, setSearchParams] = useSearchParams();
  const deseada = new URLSearchParams(Object.entries(valores).filter(([, v]) => v)).toString();
  const actual = searchParams.toString();
  useEffect(() => {
    if (deseada === actual) return;
    setSearchParams(new URLSearchParams(deseada), { replace: true, state: { [PROPIO]: true } });
  }, [deseada, actual, setSearchParams]);
}

/**
 * Clave para volver a montar una página cuando llega un enlace con otros
 * parámetros estando ya en ella (un aviso de la campana, el buscador
 * global, «atrás» o «adelante»), pero NO cuando la URL cambió porque la
 * página escribió sus propios filtros (useFiltrosEnUrl): eso borraría lo
 * que el usuario tiene abierto.
 *
 *   const clave = useClaveDeEnlace();
 *   return <Pagina key={clave} />;
 */
export function useClaveDeEnlace() {
  const { search, state } = useLocation();
  const tipo = useNavigationType();
  const [montaje, setMontaje] = useState({ search, n: 0 });
  // Estado ajustado durante el render (estado derivado de la URL).
  if (montaje.search !== search) {
    const propio = tipo === "REPLACE" && state?.[PROPIO];
    setMontaje({ search, n: propio ? montaje.n : montaje.n + 1 });
  }
  return montaje.n;
}

/** El valor si está entre los permitidos; si no, "" (enlaces viejos o editados a mano). */
export function valorPermitido(valor, permitidos) {
  return valor && permitidos.includes(valor) ? valor : "";
}
