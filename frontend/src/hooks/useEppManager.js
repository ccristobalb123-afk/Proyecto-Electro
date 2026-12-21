import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import * as eppService from "../services/eppService";
import { useAsyncList } from "./useAsyncList";
import { useDebounce } from "./useDebounce";
import { useModal } from "./useModal";
import { useFiltrosEnUrl, valorPermitido } from "./useFiltrosEnUrl";
import { useConfirm } from "../context/ConfirmContext";
import { useToast } from "../context/ToastContext";
import { slugsPermitidos } from "../utils/empresas";
import { esDiaValido } from "../utils/vigenciaInspeccion";

export const VISTAS = ["epp", "trabajadores", "tipos"];

export const MOTIVOS_EPP = {
  DOTACION: { letra: "D", texto: "Dotación normal" },
  RENOVACION: { letra: "H", texto: "Renovación por deterioro" },
  REPOSICION: { letra: "R", texto: "Reposición por hurto/pérdida" },
};

export const ESTADO_LABEL_EPP = {
  vigente: "Vigente",
  porvencer: "Por renovar",
  vencido: "Renovación vencida",
  sinrenovacion: "Sin renovación",
  reemplazada: "Reemplazada",
};

const diaOVacio = (v) => (v && esDiaValido(v) ? v : "");

// Por qué se agrupa: en «Por EPP» una ficha por tipo; en «Por trabajador»,
// una por persona. Cada ficha resume cuántas entregas vigentes vencieron o
// están por renovarse (solo las últimas de cada dotación cuentan).
function agrupar(entregas, porTrabajador) {
  const grupos = new Map();
  for (const e of entregas) {
    const clave = porTrabajador ? `p${e.personalId}` : `t${e.tipoEppId}`;
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        clave,
        titulo: porTrabajador ? e.trabajador : e.tipo,
        dni: e.dni,
        iniciales: e.iniciales,
        personalId: e.personalId,
        tipoEppId: e.tipoEppId,
        empresas: new Set(),
        entregas: [],
        vencidas: 0,
        porRenovar: 0,
        personas: new Set(),
      });
    }
    const g = grupos.get(clave);
    g.entregas.push(e);
    g.empresas.add(e.empresa);
    g.personas.add(e.personalId);
    if (e.estado === "vencido") g.vencidas += 1;
    if (e.estado === "porvencer") g.porRenovar += 1;
  }
  return [...grupos.values()]
    .map((g) => ({ ...g, empresas: [...g.empresas], personas: g.personas.size }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));
}

/**
 * Lógica de la página Entrega de EPP. Filtros en la URL
 * (?vista=trabajadores&empresa=…&tipo=…&motivo=…&estado=…&desde=…&hasta=…&q=…):
 * el aviso de renovación llega con ?vista=trabajadores&q=<dni>.
 */
export function useEppManager() {
  const { confirmar } = useConfirm();
  const { mostrarToast } = useToast();
  const [searchParams] = useSearchParams();

  const [vista, setVista] = useState(() => valorPermitido(searchParams.get("vista"), VISTAS) || "epp");
  const [empresa, setEmpresa] = useState(() => valorPermitido(searchParams.get("empresa"), slugsPermitidos()));
  const [tipo, setTipo] = useState(() => (/^\d+$/.test(searchParams.get("tipo") || "") ? searchParams.get("tipo") : ""));
  const [motivo, setMotivo] = useState(() => valorPermitido(searchParams.get("motivo"), Object.keys(MOTIVOS_EPP)));
  const [estado, setEstado] = useState(() => valorPermitido(searchParams.get("estado"), Object.keys(ESTADO_LABEL_EPP)));
  const [desde, setDesde] = useState(() => diaOVacio(searchParams.get("desde")));
  const [hasta, setHasta] = useState(() => diaOVacio(searchParams.get("hasta")));
  const [busqueda, setBusqueda] = useState(searchParams.get("q") || "");
  const q = useDebounce(busqueda, 400).trim();
  useFiltrosEnUrl({ vista: vista === "epp" ? "" : vista, q, empresa, tipo, motivo, estado, desde, hasta });

  // Un rango al revés no se pide (el backend lo rechazaría): se avisa.
  const rangoInvalido = Boolean(desde && hasta && desde > hasta);

  const tipos = useAsyncList((signal) => eppService.listarTipos({ signal }), []);
  const entregas = useAsyncList(
    (signal) =>
      rangoInvalido
        ? Promise.resolve([])
        : eppService.listarEntregas({ empresa, tipo, motivo, estado, desde, hasta, q, signal }),
    [empresa, tipo, motivo, estado, desde, hasta, q, rangoInvalido]
  );
  const personal = useAsyncList((signal) => eppService.listarPersonal({ signal }), []);

  const hayFiltrosActivos = Boolean(empresa || tipo || motivo || estado || desde || hasta || q);
  const grupos = useMemo(() => agrupar(entregas.data, vista === "trabajadores"), [entregas.data, vista]);

  // Fichas abiertas o cerradas a mano para la búsqueda actual; buscando, se
  // abren solas (quien llega desde un aviso viene a ver esa persona).
  const [aperturas, setAperturas] = useState({ q: "", porClave: {} });
  const porClave = aperturas.q === q ? aperturas.porClave : {};
  const fichaAbierta = (clave) => porClave[clave] ?? (q !== "" || grupos.length === 1);
  const fijarFicha = (clave, abierta) => setAperturas({ q, porClave: { ...porClave, [clave]: abierta } });

  const modalEntrega = useModal(); // dato: { entrega } (editar) o { personalId?, tipoEppId? } (nueva)
  const modalKardex = useModal(); // dato: { tipos?, personal?, titulo }
  const modalTipo = useModal(); // dato: tipo a editar o null

  const recargarTodo = useCallback(() => {
    entregas.reload();
    tipos.reload();
    personal.reload();
  }, [entregas, tipos, personal]);

  function cambiarVista(v) {
    setVista(v);
  }

  async function guardarEntrega(datos, id) {
    const r = id ? await eppService.actualizarEntrega(id, datos) : await eppService.crearEntrega(datos);
    mostrarToast(id ? "Entrega actualizada" : "Entrega registrada", { tipo: "success" });
    if (r?.aviso) mostrarToast(r.aviso, { tipo: "info" });
    recargarTodo();
    return r;
  }

  async function eliminarEntrega(e) {
    await confirmar({
      titulo: `¿Eliminar la entrega de ${e.tipo}?`,
      mensaje: `Se eliminará la entrega del ${e.entrega} a ${e.trabajador} (${e.cantidad} u.). Dejará de verse y de avisar su renovación; queda registrado quién la eliminó y cuándo.`,
      tipo: "peligro",
      textoConfirmar: "Eliminar entrega",
      textoCargando: "Eliminando…",
      accion: async () => {
        await eppService.eliminarEntrega(e.id);
        mostrarToast("Entrega eliminada", { tipo: "success" });
        recargarTodo();
      },
    });
  }

  async function guardarTipo(datos, id) {
    const r = id ? await eppService.actualizarTipo(id, datos) : await eppService.crearTipo(datos);
    mostrarToast(id ? "EPP actualizado" : "EPP agregado al catálogo", { tipo: "success" });
    tipos.reload();
    if (id) entregas.reload();
    return r;
  }

  async function cambiarActivoTipo(t) {
    const activar = !t.activo;
    await confirmar({
      titulo: activar ? `¿Activar «${t.nombre}»?` : `¿Desactivar «${t.nombre}»?`,
      mensaje: activar
        ? "Se podrá elegir otra vez en las entregas nuevas y volverá a avisar sus renovaciones."
        : "No se podrá elegir en entregas nuevas y dejará de avisar sus renovaciones. Las entregas ya registradas se conservan.",
      textoConfirmar: activar ? "Activar" : "Desactivar",
      textoCargando: "Guardando…",
      accion: async () => {
        await eppService.actualizarTipo(t.id, { activo: activar });
        mostrarToast(activar ? "EPP activado" : "EPP desactivado", { tipo: "success" });
        tipos.reload();
        entregas.reload();
      },
    });
  }

  async function eliminarTipo(t) {
    await confirmar({
      titulo: `¿Eliminar «${t.nombre}» del catálogo?`,
      mensaje: "Solo se puede eliminar un EPP que nunca se entregó. Esta acción no se puede deshacer.",
      tipo: "peligro",
      textoConfirmar: "Eliminar EPP",
      textoCargando: "Eliminando…",
      accion: async () => {
        await eppService.eliminarTipo(t.id);
        mostrarToast("EPP eliminado del catálogo", { tipo: "success" });
        tipos.reload();
      },
      alternativa: (err) =>
        err?.code === "TIPO_EPP_EN_USO" && t.activo
          ? {
              texto: "Desactivar en su lugar",
              textoCargando: "Desactivando…",
              accion: async () => {
                await eppService.actualizarTipo(t.id, { activo: false });
                mostrarToast("EPP desactivado", { tipo: "success" });
                tipos.reload();
                entregas.reload();
              },
            }
          : null,
    });
  }

  async function descargarKardex(filtros) {
    const nombre = await eppService.descargarKardex(filtros);
    mostrarToast(`Descargado ${nombre}`, { tipo: "success" });
  }

  function limpiarFiltros() {
    setEmpresa("");
    setTipo("");
    setMotivo("");
    setEstado("");
    setDesde("");
    setHasta("");
    setBusqueda("");
  }

  return {
    vista, cambiarVista,
    empresa, setEmpresa, tipo, setTipo, motivo, setMotivo, estado, setEstado,
    desde, setDesde, hasta, setHasta, busqueda, setBusqueda, rangoInvalido,
    hayFiltrosActivos, limpiarFiltros,
    tipos, entregas, personal, grupos,
    fichaAbierta, fijarFicha,
    modalEntrega, modalKardex, modalTipo,
    guardarEntrega, eliminarEntrega, guardarTipo, cambiarActivoTipo, eliminarTipo, descargarKardex,
  };
}
