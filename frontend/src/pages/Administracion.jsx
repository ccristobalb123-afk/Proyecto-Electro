import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { Modal, ModalActions } from "../components/shared/Modal";
import ModalPasswordGenerada from "../components/administracion/ModalPasswordGenerada";
import VigenciasInspeccion from "../components/administracion/VigenciasInspeccion";
import EmpresasPanel from "../components/administracion/EmpresasPanel";
import { PESTANAS, PESTANA, PESTANA_ACTIVA, PESTANA_NORMAL } from "../components/shared/clasesPestanas";
import { IconLock, IconMoreVertical, IconPlus, IconTrash } from "../components/icons/Icons";
import MenuAcciones from "../components/shared/MenuAcciones";
import * as usuariosService from "../services/usuariosService";
import { MODULOS_DISPONIBLES } from "../services/rolesService";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { useAuth } from "../context/AuthContext";
import { useDebounce } from "../hooks/useDebounce";
import { useAsyncList } from "../hooks/useAsyncList";
import { useModal } from "../hooks/useModal";
import { useAccion } from "../hooks/useAccion";
import { useClaveDeEnlace, useFiltrosEnUrl, valorPermitido } from "../hooks/useFiltrosEnUrl";
import { BotonCarga } from "../components/shared/Carga";
import Esqueleto from "../components/shared/Esqueleto";
import EstadoVacio from "../components/shared/EstadoVacio";
import EstadoError from "../components/shared/EstadoError";
import "./Administracion.css";
import { CAMPO, ERROR_CAMPO } from "../components/shared/clasesModal";
import { CABECERA_TARJETA, ETIQUETA_TARJETA, GRILLA_TARJETAS, PIE_TARJETA, TARJETA as TARJETA_BASE } from "../components/shared/clasesTarjeta";
import EtiquetaEmpresa from "../components/shared/EtiquetaEmpresa";
import { useEmpresas } from "../hooks/useEmpresas";
import { empresasPermitidas, posicionEmpresa } from "../utils/empresas";

// ---------- Tarjetas de usuario ----------
// Ganchos que se quedan con su nombre: usuarios-grid (responsive.css: una
// columna en celular), usuario-card (tarjetas.css: el borde suave lo pone
// ahí) y usuario-card-footer (responsive.css: en celular la acción principal
// ocupa el ancho que queda y «⋮» va a su lado). En celular (max-md:) el usuario y el
// correo se leen completos: "SuperAdmin" baja debajo del nombre, alineado con
// él (avatar 38px + 10px de separación = 48px).
const GRILLA = `usuarios-grid ${GRILLA_TARJETAS}`;
const TARJETA = `usuario-card ${TARJETA_BASE}`;
const TARJETA_INACTIVA = "opacity-60";
const TARJETA_ARRIBA = `${CABECERA_TARJETA} max-md:flex-wrap max-md:gap-y-2`;
const AVATAR = "flex size-[38px] shrink-0 items-center justify-center rounded-[50%] bg-accion-tint text-[13px] font-bold text-accion-dark";
const INFO = "min-w-0 flex-1 max-md:basis-[calc(100%-48px)]";
const NOMBRE = "text-[14px] font-bold text-text";
const CORREO = "mt-0.5 truncate text-[12px] text-muted max-md:whitespace-normal max-md:wrap-anywhere";
const CARGO = "mt-0.5 text-[12px] text-text wrap-anywhere";
const MARCA_SUPERADMIN = "whitespace-nowrap rounded-[999px] bg-accion-tint px-[9px] py-1 text-xs font-bold uppercase tracking-[0.02em] text-accion-dark max-md:ml-12";
// En celular, empresas y ventanas quedan a 6px entre sí (como entre líneas de
// ventanas), en vez de leerse como dos bloques.
const CUERPO = "mt-0.5 flex flex-1 flex-col gap-2 border-t border-t-border px-4 pt-3 pb-3.5 max-md:gap-1.5";
const ETIQUETA = ETIQUETA_TARJETA;
const EMPRESAS = "flex flex-wrap gap-1.5";
const MODULOS = "mt-2 flex flex-wrap gap-1.5 max-md:mt-0";
const PILDORA = "rounded-[999px] border border-border bg-paper px-[9px] py-[3px] text-xs font-medium text-text";
const INACTIVO = "self-start rounded-[999px] bg-danger-tint px-[9px] py-[3px] text-xs font-semibold text-danger-dark";
const PIE = `usuario-card-footer ${PIE_TARJETA}`;
const TU_CUENTA = "ml-auto text-xs font-semibold text-muted";

// ---------- Formulario de usuario ----------
// La casilla de SuperAdmin y las de ventanas y empresas van dentro de CAMPO,
// cuya regla [&_label]:block (0-1-1) les ganaría el display: por eso
// [&&]:flex (0-2-0). Ganchos: modulos-check y empresas-check (responsive.css:
// 44px táctiles) y superadmin-toggle (Administracion.css: su cursor).
const SUPERADMIN = "superadmin-toggle [&&]:flex items-center gap-2.5 rounded border border-border px-3 py-2.5";
const SUPERADMIN_CASILLA = "h-auto w-auto shrink-0";
const SUPERADMIN_TEXTO = "flex flex-col";
const SUPERADMIN_TITULO = "text-[13px]";
const SUPERADMIN_DETALLE = "text-xs text-muted";
// En celular, las ventanas van en 2 columnas parejas.
const VENTANAS = "modulos-check flex flex-wrap gap-2 max-md:grid max-md:grid-cols-2";
const CASILLA = "[&&]:flex cursor-pointer items-center gap-[7px] rounded border text-[13px]";
const VENTANA = `${CASILLA} px-3 py-2`;
const EMPRESAS_CHECK = "empresas-check flex flex-wrap gap-2.5";
const EMPRESA = `${CASILLA} px-3.5 py-2`;
const NO_ELEGIDA = "border-border";
// Elegida: cobre (ventanas y empresas 1.ª, 3.ª…) o azul (empresas 2.ª, 4.ª…,
// como ElectroSAC), igual que el selector de empresa de los formularios.
const ELEGIDA = "border-accion bg-accion-tint text-accion-dark";
const ELEGIDA_ELECTRO = "border-electro bg-electro-tint text-electro-dark";
const ELEGIDA_EMPRESA = [ELEGIDA, ELEGIDA_ELECTRO];
const EMPRESAS_AYUDA = "mx-0 mt-0 mb-2 text-[12px] text-muted";
const TEXTO_MODAL = "mb-1 text-[13.5px] leading-[1.5] text-text";

function iniciales(nombre) {
  return nombre.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

function nombreModulo(id) {
  return MODULOS_DISPONIBLES.find((m) => m.id === id)?.nombre || id;
}

// Empresas marcadas al crear: las mismas que tiene quien lo crea.
function formUsuarioVacio(empresas = []) {
  return { usuario: "", nombre: "", correo: "", cargo: "", esSuperAdmin: false, modulos: ["dashboard"], empresas };
}

/**
 * Casillas de «Empresas con acceso». Un SuperAdmin puede dar cualquier
 * empresa; los demás, solo las suyas (lo valida también el backend). Si el
 * usuario editado ya tiene una que no está en la lista, se muestra igual.
 */
function CasillasEmpresas({ lista, elegidas, puedeTodas, onCambiar }) {
  const visibles = lista.filter((e) => puedeTodas || e.permitida || elegidas.includes(e.slug));
  return (
    <fieldset className={CAMPO}>
      <legend>Empresas con acceso</legend>
      <p className={EMPRESAS_AYUDA}>
        {visibles.length === 2 ? "Puedes marcar las dos si trabaja para ambas empresas." : "Puedes marcar varias si trabaja para más de una empresa."}
      </p>
      <div className={EMPRESAS_CHECK}>
        {visibles.map((e) => (
          <label key={e.slug} className={`${EMPRESA} ${elegidas.includes(e.slug) ? ELEGIDA_EMPRESA[posicionEmpresa(e.slug, lista) % 2] : NO_ELEGIDA}`}>
            <input type="checkbox" checked={elegidas.includes(e.slug)} onChange={() => onCambiar(e.slug)} />
            {e.nombre}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CampoCargo({ valor, onCambiar }) {
  return (
    <div className={CAMPO}>
      <label>
        Cargo (opcional)
        <input maxLength={80} value={valor} onChange={(e) => onCambiar(e.target.value)} placeholder="Ej. Supervisor SSOMA" />
      </label>
    </div>
  );
}

// Pestañas solo del SuperAdmin, en la URL (?tab=empresas o ?tab=vigencias;
// Usuarios va sin parámetro): enlaces directos desde el menú lateral, y la
// pestaña se conserva al recargar o al volver atrás.
const PESTANAS_SUPERADMIN = ["empresas", "vigencias"];

// Un enlace que llega estando ya en la página (el menú lateral, «atrás»)
// la vuelve a montar con su pestaña; los cambios de pestaña de la propia
// página no (useClaveDeEnlace).
export default function AdministracionConEnlace() {
  const clave = useClaveDeEnlace();
  return <Administracion key={clave} />;
}

function Administracion() {
  const { mostrarToast } = useToast();
  const { confirmar } = useConfirm();
  const acciones = useAccion();
  const guardando = acciones.ocupado("modal");
  const [errorReset, setErrorReset] = useState("");
  const { usuario: usuarioActual } = useAuth();
  // "Vigencias de inspección" solo la ve el SuperAdmin (el backend también
  // la protege: 403 para cualquier otro usuario).
  const esSuperAdmin = !!usuarioActual?.esSuperAdmin;
  const empresas = useEmpresas();
  const [searchParams] = useSearchParams();
  const [pestana, setPestana] = useState(() => valorPermitido(searchParams.get("tab"), PESTANAS_SUPERADMIN) || "usuarios");
  const verVigencias = esSuperAdmin && pestana === "vigencias";
  const verEmpresas = esSuperAdmin && pestana === "empresas";
  const verUsuarios = !verVigencias && !verEmpresas;
  useFiltrosEnUrl({ tab: verVigencias || verEmpresas ? pestana : "" });
  // Administración › Empresas: el botón «Nueva empresa» está en la barra
  // superior; `aperturaEmpresa` vuelve a montar el formulario en cada apertura.
  const modalEmpresa = useModal(); // dato = empresa a editar (null = nueva)
  const [aperturaEmpresa, setAperturaEmpresa] = useState(0);
  function abrirEmpresa(empresa) {
    setAperturaEmpresa((n) => n + 1);
    if (empresa) modalEmpresa.abrir(empresa);
    else {
      modalEmpresa.setDato(null);
      modalEmpresa.abrir();
    }
  }
  const [busqueda, setBusqueda] = useState("");
  const busquedaDebounced = useDebounce(busqueda, 400);

  const modalNuevo = useModal();
  const modalEditar = useModal(); // dato = usuario seleccionado
  const modalReset = useModal(); // dato = usuario seleccionado

  const [fUsuario, setFUsuario] = useState(formUsuarioVacio());
  const [fUsuarioEditar, setFUsuarioEditar] = useState(formUsuarioVacio());
  const [errorUsuario, setErrorUsuario] = useState("");
  const [modalPassword, setModalPassword] = useState({ abierto: false, nombreUsuario: "", password: "", correoEnviado: true });

  // TODO backend: cuando exista paginación (punto 1.16), pasar
  // { page, pageSize } acá y guardar el total para el paginador.
  const {
    data: usuarios,
    setData: setUsuarios,
    loading: cargando,
    error,
    reload,
  } = useAsyncList(
    (signal) => usuariosService.listarUsuarios({ q: busquedaDebounced, signal }),
    [busquedaDebounced]
  );

  function abrirNuevo() {
    setFUsuario(formUsuarioVacio(empresasPermitidas(empresas).map((e) => e.slug)));
    setErrorUsuario("");
    modalNuevo.abrir();
  }

  function toggleEmpresa(empresa) {
    setFUsuario((prev) => {
      const tiene = prev.empresas.includes(empresa);
      const empresas = tiene ? prev.empresas.filter((e) => e !== empresa) : [...prev.empresas, empresa];
      return { ...prev, empresas };
    });
  }

  function toggleEmpresaEditar(empresa) {
    setFUsuarioEditar((prev) => {
      const tiene = prev.empresas.includes(empresa);
      const empresas = tiene ? prev.empresas.filter((e) => e !== empresa) : [...prev.empresas, empresa];
      return { ...prev, empresas };
    });
  }

  function toggleModulo(moduloId) {
    setFUsuario((prev) => {
      const tiene = prev.modulos.includes(moduloId);
      return { ...prev, modulos: tiene ? prev.modulos.filter((m) => m !== moduloId) : [...prev.modulos, moduloId] };
    });
  }

  function toggleModuloEditar(moduloId) {
    setFUsuarioEditar((prev) => {
      const tiene = prev.modulos.includes(moduloId);
      return { ...prev, modulos: tiene ? prev.modulos.filter((m) => m !== moduloId) : [...prev.modulos, moduloId] };
    });
  }

  function abrirEditar(u) {
    setFUsuarioEditar({
      usuario: u.usuario,
      nombre: u.nombre,
      correo: u.correo,
      cargo: u.cargo || "",
      esSuperAdmin: u.esSuperAdmin,
      modulos: u.modulos,
      empresas: u.empresas,
    });
    setErrorUsuario("");
    modalEditar.abrir(u);
  }

  async function handleGuardarUsuario(e) {
    e.preventDefault();
    setErrorUsuario("");
    if (!fUsuario.esSuperAdmin && fUsuario.modulos.length === 0) {
      setErrorUsuario("Marca al menos una ventana a la que este usuario pueda acceder.");
      return;
    }
    await acciones.ejecutar("modal", async () => {
      try {
        const { correoEnviado, passwordTemporal, ...nuevo } = await usuariosService.crearUsuario(fUsuario);
        setUsuarios((prev) => [nuevo, ...prev]);
        modalNuevo.cerrar();
        // El modal de la contraseña generada ya es la confirmación.
        setModalPassword({ abierto: true, nombreUsuario: nuevo.usuario, password: passwordTemporal, correoEnviado });
      } catch (err) {
        setErrorUsuario(err.message || "No se pudo crear el usuario.");
      }
    });
  }

  async function handleGuardarEdicion(e) {
    e.preventDefault();
    setErrorUsuario("");
    if (!fUsuarioEditar.esSuperAdmin && fUsuarioEditar.modulos.length === 0) {
      setErrorUsuario("Marca al menos una ventana a la que este usuario pueda acceder.");
      return;
    }
    await acciones.ejecutar("modal", async () => {
      try {
        const actualizado = await usuariosService.actualizarUsuario(modalEditar.dato.id, fUsuarioEditar);
        setUsuarios((prev) => prev.map((u) => (u.id === actualizado.id ? actualizado : u)));
        modalEditar.cerrar();
        mostrarToast("Usuario actualizado", { tipo: "success" });
      } catch (err) {
        setErrorUsuario(err.message || "No se pudieron guardar los cambios.");
      }
    });
  }

  async function handleConfirmarReset() {
    setErrorReset("");
    await acciones.ejecutar("modal", async () => {
      try {
        const { correoEnviado, passwordTemporal } = await usuariosService.resetearPassword(modalReset.dato.id);
        const nombreUsuario = modalReset.dato.usuario;
        modalReset.cerrar();
        setModalPassword({ abierto: true, nombreUsuario, password: passwordTemporal, correoEnviado });
      } catch (err) {
        setErrorReset(err.message || "No se pudo restablecer la contraseña.");
      }
    });
  }

  function reemplazarEnLista(actualizado) {
    setUsuarios((prev) => prev.map((u) => (u.id === actualizado.id ? actualizado : u)));
  }

  // Las mismas reglas que valida el backend, para no ofrecer botones
  // que solo devolverían un error: nadie se desactiva ni se elimina a
  // sí mismo, y solo un SuperAdmin gestiona a otro SuperAdmin.
  // Mismas reglas que el backend (usuarios.service.js): solo un SuperAdmin
  // edita o restablece a otro SuperAdmin, y tu propia contraseña se
  // cambia desde "Cambiar contraseña", no desde acá.
  function puedeEditar(u) {
    return !u.esSuperAdmin || !!usuarioActual?.esSuperAdmin;
  }
  function puedeRestablecer(u) {
    return u.id !== usuarioActual?.id && puedeEditar(u);
  }

  function puedeGestionar(u) {
    if (!usuarioActual || u.id === usuarioActual.id) return false;
    return !u.esSuperAdmin || usuarioActual.esSuperAdmin;
  }

  async function handleCambiarEstado(u) {
    const desactivar = u.activo;
    const ok = await confirmar({
      titulo: desactivar ? `¿Desactivar el acceso de ${u.nombre}?` : `¿Reactivar el acceso de ${u.nombre}?`,
      mensaje: desactivar
        ? "No podrá iniciar sesión y se cerrarán sus sesiones abiertas. Su historial se mantiene y puedes reactivarlo cuando quieras."
        : "Podrá volver a iniciar sesión normalmente, con los mismos permisos que tenía.",
      tipo: desactivar ? "peligro" : "normal",
      textoConfirmar: desactivar ? "Desactivar acceso" : "Reactivar acceso",
      textoCargando: desactivar ? "Desactivando…" : "Reactivando…",
      accion: async () => reemplazarEnLista(await usuariosService.cambiarEstadoUsuario(u.id, !u.activo)),
    });
    if (ok) mostrarToast(desactivar ? "Acceso desactivado" : "Acceso reactivado", { tipo: "success" });
  }

  async function handleCerrarSesiones(u) {
    let cerradas = 0;
    const ok = await confirmar({
      titulo: `¿Cerrar las sesiones de ${u.nombre}?`,
      mensaje:
        "Se cerrará su sesión en todos sus dispositivos y dejará de recibir notificaciones en ellos (por ejemplo, si perdió el celular). Podrá volver a iniciar sesión con su contraseña.",
      tipo: "peligro",
      textoConfirmar: "Cerrar sesiones",
      textoCargando: "Cerrando…",
      accion: async () => {
        cerradas = (await usuariosService.cerrarSesionesDeUsuario(u.id)).cerradas;
      },
    });
    if (ok) {
      mostrarToast(cerradas > 0 ? cerradas === 1 ? `Se cerró 1 sesión de ${u.nombre}.` : `Se cerraron ${cerradas} sesiones de ${u.nombre}.` : `${u.nombre} no tenía sesiones abiertas.`, {
        tipo: "success",
      });
    }
  }

  async function handleEliminar(u) {
    const resultado = await confirmar({
      titulo: `¿Eliminar a ${u.nombre}?`,
      mensaje: `Se eliminará el usuario @${u.usuario} de forma permanente, junto con sus permisos y sesiones. Esta acción no se puede deshacer.`,
      tipo: "peligro",
      textoConfirmar: "Eliminar usuario",
      textoCargando: "Eliminando…",
      palabraConfirmacion: u.usuario,
      accion: async () => {
        await usuariosService.eliminarUsuario(u.id);
        setUsuarios((prev) => prev.filter((x) => x.id !== u.id));
      },
      // 409 = tiene historial a su nombre: en vez de dejarlo en un error,
      // se ofrece lo que sí se puede hacer (si todavía está activo).
      alternativa: (err) =>
        err.code === "USUARIO_CON_REGISTROS" && u.activo
          ? {
              titulo: `No se puede eliminar a ${u.nombre}`,
              texto: "Desactivar acceso",
              textoCargando: "Desactivando…",
              accion: async () => reemplazarEnLista(await usuariosService.cambiarEstadoUsuario(u.id, false)),
            }
          : null,
    });
    if (resultado === true) mostrarToast("Usuario eliminado", { tipo: "success" });
    if (resultado === "alternativa") mostrarToast("Acceso desactivado", { tipo: "success" });
  }


  const usuariosFiltrados = usuarios;

  return (
    <AppShell
      title="Administración"
      topbarExtra={
        verVigencias ? null : verEmpresas ? (
          <button className="btn-primary" onClick={() => abrirEmpresa(null)} type="button">
            <IconPlus width={15} height={15} />
            <span className="topbar-accion-texto">Nueva empresa</span>
          </button>
        ) : (
          <button className="btn-primary" onClick={abrirNuevo} type="button">
            <IconPlus width={15} height={15} />
            <span className="topbar-accion-texto">Nuevo usuario</span>
          </button>
        )
      }
    >
      {esSuperAdmin && (
        <div className={PESTANAS} role="tablist" aria-label="Usuarios, empresas o vigencias de inspección">
          <button
            id="tab-usuarios"
            role="tab"
            type="button"
            aria-selected={verUsuarios}
            aria-controls="panel-administracion"
            className={`${PESTANA} ${verUsuarios ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
            onClick={() => setPestana("usuarios")}
          >
            Usuarios
          </button>
          <button
            id="tab-empresas"
            role="tab"
            type="button"
            aria-selected={verEmpresas}
            aria-controls="panel-administracion"
            className={`${PESTANA} ${verEmpresas ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
            onClick={() => setPestana("empresas")}
          >
            Empresas
          </button>
          <button
            id="tab-vigencias"
            role="tab"
            type="button"
            aria-selected={verVigencias}
            aria-controls="panel-administracion"
            className={`${PESTANA} ${verVigencias ? PESTANA_ACTIVA : PESTANA_NORMAL}`}
            onClick={() => setPestana("vigencias")}
          >
            {/* En celular, «Vigencias»: con las tres pestañas no cabía el
                nombre completo (el lector de pantalla lo sigue leyendo entero). */}
            Vigencias<span className="max-md:sr-only"> de inspección</span>
          </button>
        </div>
      )}

      <div id="panel-administracion" role={esSuperAdmin ? "tabpanel" : undefined} aria-labelledby={esSuperAdmin ? (verVigencias ? "tab-vigencias" : verEmpresas ? "tab-empresas" : "tab-usuarios") : undefined}>
        {verVigencias ? (
          <VigenciasInspeccion />
        ) : verEmpresas ? (
          <EmpresasPanel modal={modalEmpresa} apertura={aperturaEmpresa} onAbrir={abrirEmpresa} />
        ) : (
        <>
          <div className="filters">
            <div className="search">
              <label htmlFor="buscar-usuarios" className="sr-only">Buscar nombre o correo</label>
              <input id="buscar-usuarios" type="search" placeholder="Buscar nombre o correo..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
          </div>

          {cargando ? (
            <Esqueleto forma="tarjetas" cantidad={6} grilla={GRILLA} texto="Cargando usuarios…" />
          ) : error ? (
            <EstadoError error={error} onReintentar={reload} />
          ) : usuariosFiltrados.length === 0 ? (
            <EstadoVacio
              titulo={busqueda ? "No hay usuarios que coincidan con la búsqueda" : "No hay usuarios registrados todavía"}
              descripcion={busqueda ? "Prueba con otro término." : undefined}
              accionLabel={busqueda ? undefined : "Nuevo usuario"}
              onAccion={abrirNuevo}
            />
          ) : (
            <div className={GRILLA}>
              {usuariosFiltrados.map((u) => (
                <div className={`${TARJETA} ${!u.activo ? TARJETA_INACTIVA : ""}`} key={u.id}>
                  <div className={TARJETA_ARRIBA}>
                    <div className={AVATAR}>{iniciales(u.nombre)}</div>
                    <div className={INFO}>
                      <div className={NOMBRE}>{u.nombre}</div>
                      <div className={CORREO}>@{u.usuario} · {u.correo}</div>
                      {u.cargo && <div className={CARGO}>{u.cargo}</div>}
                    </div>
                    {u.esSuperAdmin && <span className={MARCA_SUPERADMIN}>SuperAdmin</span>}
                  </div>

                  <div className={CUERPO}>
                    <span className={ETIQUETA}>Acceso a</span>
                    <div className={EMPRESAS}>
                      {u.empresas.map((e) => (
                        <EtiquetaEmpresa key={e} empresa={e} corto />
                      ))}
                    </div>
                    <div className={MODULOS}>
                      {u.modulos.map((m) => (
                        <span key={m} className={PILDORA}>{nombreModulo(m)}</span>
                      ))}
                    </div>
                    {!u.activo && <span className={INACTIVO}>Acceso desactivado</span>}
                  </div>

                  {/* Visible: «Editar» y el estado (arriba). Lo demás, en «⋮»;
                      «Eliminar» al final, en rojo y separado. Todo lo que
                      desactiva, cierra sesiones o elimina pide confirmación. */}
                  <div className={PIE}>
                    {puedeEditar(u) && (
                      <button className="btn-outline-sm" type="button" onClick={() => abrirEditar(u)}>Editar</button>
                    )}
                    <MenuAcciones
                      claseBoton="icon-btn ml-auto"
                      etiqueta={`Más acciones: ${u.nombre}`}
                      titulo="Más acciones"
                      opciones={[
                        puedeRestablecer(u) && { texto: "Restablecer contraseña", icono: IconLock, onSelect: () => { setErrorReset(""); modalReset.abrir(u); } },
                        usuarioActual?.esSuperAdmin && u.id !== usuarioActual.id && { texto: "Cerrar sesiones", onSelect: () => handleCerrarSesiones(u) },
                        puedeGestionar(u) && { texto: u.activo ? "Desactivar acceso" : "Reactivar acceso", onSelect: () => handleCambiarEstado(u) },
                        puedeGestionar(u) && { texto: "Eliminar usuario", icono: IconTrash, peligro: true, onSelect: () => handleEliminar(u) },
                      ]}
                    >
                      <IconMoreVertical width={16} height={16} />
                    </MenuAcciones>
                    {usuarioActual?.id === u.id && <span className={TU_CUENTA}>Tu cuenta</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
        )}
      </div>

      {/* ===== Modal: Nuevo usuario ===== */}
      <Modal open={modalNuevo.abierto} ocupado={guardando} title="Nuevo usuario" subtitle="El usuario recibirá una contraseña temporal en su correo." onClose={modalNuevo.cerrar}>
        <form onSubmit={handleGuardarUsuario}>
          <div className={CAMPO}>
            <label>
              Nombre completo
              <input required value={fUsuario.nombre} onChange={(e) => setFUsuario({ ...fUsuario, nombre: e.target.value })} placeholder="Ej. Milagros Ríos" />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Usuario (para iniciar sesión)
              <input required autoCapitalize="none" autoCorrect="off" spellCheck={false} value={fUsuario.usuario} onChange={(e) => setFUsuario({ ...fUsuario, usuario: e.target.value })} placeholder="Ej. mrios" />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Correo (solo para recuperar la contraseña)
              <input required type="email" value={fUsuario.correo} onChange={(e) => setFUsuario({ ...fUsuario, correo: e.target.value })} placeholder="nombre@corevex.pe" />
            </label>
          </div>
          <CampoCargo valor={fUsuario.cargo} onCambiar={(cargo) => setFUsuario({ ...fUsuario, cargo })} />
          <div className={CAMPO}>
            <label className={SUPERADMIN}>
              <input className={SUPERADMIN_CASILLA} type="checkbox" checked={fUsuario.esSuperAdmin} onChange={(e) => setFUsuario({ ...fUsuario, esSuperAdmin: e.target.checked })} />
              <div className={SUPERADMIN_TEXTO}>
                <strong className={SUPERADMIN_TITULO}>SuperAdmin</strong>
                <span className={SUPERADMIN_DETALLE}>Control total del sistema — acceso a todas las ventanas y pide código de verificación (MFA)</span>
              </div>
            </label>
          </div>
          {!fUsuario.esSuperAdmin && (
            <fieldset className={CAMPO}>
              <legend>Ventanas con acceso</legend>
              <div className={VENTANAS}>
                {MODULOS_DISPONIBLES.map((m) => (
                  <label key={m.id} className={`${VENTANA} ${fUsuario.modulos.includes(m.id) ? ELEGIDA : NO_ELEGIDA}`}>
                    <input type="checkbox" checked={fUsuario.modulos.includes(m.id)} onChange={() => toggleModulo(m.id)} />
                    {m.nombre}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <CasillasEmpresas lista={empresas} elegidas={fUsuario.empresas} puedeTodas={esSuperAdmin} onCambiar={toggleEmpresa} />
          {errorUsuario && <p className={ERROR_CAMPO} role="alert">{errorUsuario}</p>}
          <ModalActions onCancel={modalNuevo.cerrar}>
            <BotonCarga type="submit" cargando={guardando} textoCargando="Creando usuario…">
              Crear usuario
            </BotonCarga>
          </ModalActions>
        </form>
      </Modal>

      {/* ===== Modal: Editar usuario ===== */}
      <Modal open={modalEditar.abierto} ocupado={guardando} title="Editar usuario" subtitle={modalEditar.dato ? modalEditar.dato.nombre : ""} onClose={modalEditar.cerrar}>
        <form onSubmit={handleGuardarEdicion}>
          <div className={CAMPO}>
            <label>
              Nombre completo
              <input required value={fUsuarioEditar.nombre} onChange={(e) => setFUsuarioEditar({ ...fUsuarioEditar, nombre: e.target.value })} placeholder="Ej. Milagros Ríos" />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Usuario (para iniciar sesión)
              <input required autoCapitalize="none" autoCorrect="off" spellCheck={false} value={fUsuarioEditar.usuario} onChange={(e) => setFUsuarioEditar({ ...fUsuarioEditar, usuario: e.target.value })} placeholder="Ej. mrios" />
            </label>
          </div>
          <div className={CAMPO}>
            <label>
              Correo (solo para recuperar la contraseña)
              <input required type="email" value={fUsuarioEditar.correo} onChange={(e) => setFUsuarioEditar({ ...fUsuarioEditar, correo: e.target.value })} placeholder="nombre@corevex.pe" />
            </label>
          </div>
          <CampoCargo valor={fUsuarioEditar.cargo} onCambiar={(cargo) => setFUsuarioEditar({ ...fUsuarioEditar, cargo })} />
          <div className={CAMPO}>
            <label className={SUPERADMIN}>
              <input className={SUPERADMIN_CASILLA} type="checkbox" checked={fUsuarioEditar.esSuperAdmin} onChange={(e) => setFUsuarioEditar({ ...fUsuarioEditar, esSuperAdmin: e.target.checked })} />
              <div className={SUPERADMIN_TEXTO}>
                <strong className={SUPERADMIN_TITULO}>SuperAdmin</strong>
                <span className={SUPERADMIN_DETALLE}>Control total del sistema — acceso a todas las ventanas y pide código de verificación (MFA)</span>
              </div>
            </label>
          </div>
          {!fUsuarioEditar.esSuperAdmin && (
            <fieldset className={CAMPO}>
              <legend>Ventanas con acceso</legend>
              <div className={VENTANAS}>
                {MODULOS_DISPONIBLES.map((m) => (
                  <label key={m.id} className={`${VENTANA} ${fUsuarioEditar.modulos.includes(m.id) ? ELEGIDA : NO_ELEGIDA}`}>
                    <input type="checkbox" checked={fUsuarioEditar.modulos.includes(m.id)} onChange={() => toggleModuloEditar(m.id)} />
                    {m.nombre}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <CasillasEmpresas lista={empresas} elegidas={fUsuarioEditar.empresas} puedeTodas={esSuperAdmin} onCambiar={toggleEmpresaEditar} />
          {errorUsuario && <p className={ERROR_CAMPO} role="alert">{errorUsuario}</p>}
          <ModalActions onCancel={modalEditar.cerrar}>
            <BotonCarga type="submit" cargando={guardando} textoCargando="Guardando…">
              Guardar cambios
            </BotonCarga>
          </ModalActions>
        </form>
      </Modal>

      {/* ===== Modal: Restablecer contraseña ===== */}
      <Modal
        open={modalReset.abierto}
        ocupado={guardando}
        title="Restablecer contraseña"
        subtitle={modalReset.dato ? `Se generará una contraseña temporal para ${modalReset.dato.nombre}.` : ""}
        onClose={modalReset.cerrar}
      >
        <p className={TEXTO_MODAL}>
          {modalReset.dato?.nombre} tendrá que cambiarla la próxima vez que inicie sesión.
        </p>
        {errorReset && <p className={ERROR_CAMPO} role="alert">{errorReset}</p>}
        <ModalActions onCancel={modalReset.cerrar}>
          <BotonCarga cargando={guardando} textoCargando="Generando…" onClick={handleConfirmarReset}>
            Generar contraseña temporal
          </BotonCarga>
        </ModalActions>
      </Modal>


      <ModalPasswordGenerada
        open={modalPassword.abierto}
        onClose={() => setModalPassword({ ...modalPassword, abierto: false })}
        nombreUsuario={modalPassword.nombreUsuario}
        password={modalPassword.password}
        correoEnviado={modalPassword.correoEnviado}
      />
    </AppShell>
  );
}
