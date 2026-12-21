import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useSalidaAnimada } from "../../hooks/useSalidaAnimada";
import { IconCheckCircle } from "../icons/Icons";

/* Botón que abre un menú de acciones (patrón «menu button» de WAI-ARIA).
   Lo usan el «+» de Operaciones, el «⋮» de las tarjetas y el botón
   flotante (FAB) en celular.

   Teclado: Enter, Espacio o flecha abajo abren el menú con el foco en la
   primera opción; flecha arriba, en la última. Dentro: flechas (con vuelta
   al principio), Inicio y Fin; Escape cierra y devuelve el foco al botón;
   Tab cierra y sigue al siguiente elemento. Al elegir una opción el foco
   vuelve al botón ANTES de ejecutarla: así el modal o la confirmación que
   abra se lo devuelve al cerrarse.

   Posición: fixed, medida al abrir. Se alinea con el borde derecho del
   botón (o el izquierdo con alinear="inicio"); si abajo no entra, se abre
   hacia arriba (el FAB, las tarjetas al pie de la pantalla), y nunca se
   sale por los lados (8 px de margen). Se cierra al hacer scroll o cambiar
   el tamaño de la ventana, en vez de quedar flotando lejos del botón.

   Movimiento: baja desde el botón (o sube, si se abrió hacia arriba) y
   crece desde el 96 %; sale en 120 ms (@keyframes surgir…, desvanecer… en
   motion.css; con movimiento reducido, solo fundido). */

const MARGEN = 8;
const SEPARACION = 4;

const MENU = `fixed z-(--z-dropdown-menu) flex min-w-[208px] max-w-[min(320px,calc(100vw-16px))] flex-col rounded-lg border border-border
  [background:var(--card)] p-1 [box-shadow:var(--sombra-2)] origin-top-right data-[lado=arriba]:origin-bottom-right`;
const MENU_ENTRADA = `animate-[surgir-abajo_var(--duracion-3)_var(--curva-salida)_both]
  data-[lado=arriba]:animate-[surgir_var(--duracion-3)_var(--curva-salida)_both]`;
const MENU_SALIDA = `pointer-events-none animate-[desvanecer-arriba_var(--duracion-salida)_var(--curva-acelera)_both]
  data-[lado=arriba]:animate-[desvanecer_var(--duracion-salida)_var(--curva-acelera)_both]`;
// Opción: 40 px (44 px con pantalla táctil). El foco con teclado lleva el
// anillo de foco.css y además el mismo fondo del hover.
const OPCION = `flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-sm [border:none] [background:transparent] px-3 py-2 text-left
  font-body text-[13.5px] leading-[1.3] font-medium pointer-coarse:min-h-11
  [transition:background-color_var(--duracion-1)_var(--curva-estandar)] [&_svg]:size-4 [&_svg]:shrink-0`;
const OPCION_NORMAL = "text-text hover:[background:var(--control-fondo-hover)] focus-visible:[background:var(--control-fondo-hover)]";
const OPCION_PELIGRO = "text-danger-dark hover:[background:var(--danger-tint)] focus-visible:[background:var(--danger-tint)]";
const OPCION_DESHABILITADA = "cursor-not-allowed text-(--deshabilitado-texto)";
const DESCRIPCION = "mt-0.5 block text-xs font-normal text-muted";
// Opción elegida (selector de subsección del encabezado): menuitemradio con
// aria-checked, en negrita y con la marca al final.
const OPCION_MARCADA = "font-semibold [&>svg:last-child]:ml-auto [&>svg:last-child]:text-accion";
const SEPARADOR = "mx-2 my-1 h-px shrink-0 [background:var(--border)]";

/**
 * @param {object} props
 * @param {Array<null|false|{texto:string, onSelect:Function, peligro?:boolean, descripcion?:string, icono?:any, deshabilitado?:boolean, motivo?:string, marcada?:boolean}>} props.opciones
 *   Las falsas se omiten (permisos, estado). Las de peligro van al final,
 *   separadas del resto por una línea. Con `marcada` (true/false) en las
 *   opciones, el menú es de elección única: role="menuitemradio" y
 *   aria-checked (el selector de subsección del encabezado).
 * @param {string} [props.etiqueta]  aria-label del botón (si no tiene texto visible)
 * @param {string} [props.titulo]    title del botón
 * @param {string} props.claseBoton
 * @param {"fin"|"inicio"} [props.alinear]
 * @param {React.ReactNode} props.children  contenido del botón
 */
export default function MenuAcciones({ opciones, etiqueta, titulo, claseBoton, alinear = "fin", children }) {
  const lista = opciones.filter(Boolean);
  const normales = lista.filter((o) => !o.peligro);
  const peligrosas = lista.filter((o) => o.peligro);
  const [abierto, setAbierto] = useState(false);
  const { montado, saliendo } = useSalidaAnimada(abierto);
  const botonRef = useRef(null);
  const menuRef = useRef(null);
  // Qué opción recibe el foco al abrir: la primera o, con flecha arriba, la última.
  const enfocarAlAbrir = useRef("primera");
  const idBoton = useId();
  const idMenu = useId();

  function opcionesDelMenu() {
    return Array.from(menuRef.current?.querySelectorAll('[role="menuitem"], [role="menuitemradio"]') ?? []);
  }

  function abrir(cual = "primera") {
    enfocarAlAbrir.current = cual;
    setAbierto(true);
  }

  function cerrar({ devolverFoco = true } = {}) {
    setAbierto(false);
    if (devolverFoco) botonRef.current?.focus();
  }

  // Al abrir (antes de pintar): posición y foco en la opción que toca.
  useLayoutEffect(() => {
    if (!abierto) return;
    const menu = menuRef.current;
    const boton = botonRef.current;
    if (!menu || !boton) return;
    const b = boton.getBoundingClientRect();
    const ancho = document.documentElement.clientWidth;
    const alto = window.innerHeight;
    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    let izquierda = alinear === "inicio" ? b.left : b.right - mw;
    izquierda = Math.min(Math.max(MARGEN, izquierda), ancho - mw - MARGEN);
    let arriba = b.bottom + SEPARACION;
    let lado = "abajo";
    if (arriba + mh > alto - MARGEN) {
      if (b.top - SEPARACION - mh >= MARGEN) {
        arriba = b.top - SEPARACION - mh;
        lado = "arriba";
      } else {
        arriba = Math.max(MARGEN, alto - MARGEN - mh);
      }
    }
    menu.style.left = `${Math.round(izquierda)}px`;
    menu.style.top = `${Math.round(arriba)}px`;
    menu.dataset.lado = lado;
    const items = opcionesDelMenu();
    (enfocarAlAbrir.current === "ultima" ? items[items.length - 1] : items[0])?.focus({ preventScroll: true });
  }, [abierto, alinear]);

  // Abierto: un clic o toque fuera lo cierra (sin mover el foco: queda
  // donde se tocó); el scroll de la página o un cambio de tamaño, también.
  useEffect(() => {
    if (!abierto) return undefined;
    function fuera(e) {
      if (menuRef.current?.contains(e.target) || botonRef.current?.contains(e.target)) return;
      setAbierto(false);
    }
    function alDesplazar(e) {
      if (menuRef.current?.contains(e.target)) return;
      setAbierto(false);
    }
    function alRedimensionar() {
      setAbierto(false);
    }
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("scroll", alDesplazar, true);
    window.addEventListener("resize", alRedimensionar);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("scroll", alDesplazar, true);
      window.removeEventListener("resize", alRedimensionar);
    };
  }, [abierto]);

  function teclaEnBoton(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      abrir("primera");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      abrir("ultima");
    }
  }

  function teclaEnMenu(e) {
    const items = opcionesDelMenu();
    const actual = items.indexOf(document.activeElement);
    const mover = (i) => items[(i + items.length) % items.length]?.focus({ preventScroll: true });
    if (e.key === "ArrowDown") {
      e.preventDefault();
      mover(actual + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      mover(actual - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      mover(0);
    } else if (e.key === "End") {
      e.preventDefault();
      mover(items.length - 1);
    } else if (e.key === "Escape") {
      // Que no cierre también el modal o el panel de atrás.
      e.preventDefault();
      e.stopPropagation();
      cerrar();
    } else if (e.key === "Tab") {
      cerrar({ devolverFoco: false });
    }
  }

  function elegir(opcion) {
    if (opcion.deshabilitado) return;
    cerrar();
    opcion.onSelect();
  }

  // Función que dibuja (no un componente anidado): un componente definido
  // acá se volvería a montar en cada render y el foco se perdería.
  function dibujarOpcion(opcion) {
    const Icono = opcion.icono;
    const tono = opcion.deshabilitado ? OPCION_DESHABILITADA : opcion.peligro ? OPCION_PELIGRO : OPCION_NORMAL;
    return (
      <button
        key={opcion.texto}
        type="button"
        role={opcion.marcada === undefined ? "menuitem" : "menuitemradio"}
        aria-checked={opcion.marcada === undefined ? undefined : opcion.marcada}
        tabIndex={-1}
        className={`${OPCION} ${tono} ${opcion.marcada ? OPCION_MARCADA : ""}`}
        aria-disabled={opcion.deshabilitado || undefined}
        title={opcion.deshabilitado ? opcion.motivo : undefined}
        onClick={() => elegir(opcion)}
      >
        {Icono && <Icono aria-hidden="true" />}
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {opcion.texto}
          {opcion.descripcion && <span className={DESCRIPCION}>{opcion.descripcion}</span>}
        </span>
        {opcion.marcada && <IconCheckCircle aria-hidden="true" />}
      </button>
    );
  }

  if (lista.length === 0) return null;

  return (
    <>
      <button
        ref={botonRef}
        id={idBoton}
        type="button"
        className={claseBoton}
        aria-label={etiqueta}
        title={titulo}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        onClick={() => (abierto ? cerrar() : abrir("primera"))}
        onKeyDown={teclaEnBoton}
      >
        {children}
      </button>
      {montado && (
        <div
          ref={menuRef}
          id={idMenu}
          role="menu"
          aria-labelledby={idBoton}
          className={`${MENU} ${saliendo ? MENU_SALIDA : MENU_ENTRADA}`}
          inert={saliendo || undefined}
          onKeyDown={teclaEnMenu}
        >
          {normales.map(dibujarOpcion)}
          {normales.length > 0 && peligrosas.length > 0 && <div role="separator" className={SEPARADOR} />}
          {peligrosas.map(dibujarOpcion)}
        </div>
      )}
    </>
  );
}
