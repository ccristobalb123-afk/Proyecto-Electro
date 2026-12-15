import { useSyncExternalStore } from "react";
import { obtenerEmpresas, suscribirEmpresas } from "../utils/empresas";

/**
 * Lista de empresas (orden de alta, con `permitida`), que se repinta sola
 * cuando Administración › Empresas da de alta o edita una. Ver utils/empresas.js.
 */
export function useEmpresas() {
  return useSyncExternalStore(suscribirEmpresas, obtenerEmpresas, obtenerEmpresas);
}
