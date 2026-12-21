import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  IconDashboard,
  IconRrhh,
  IconOperaciones,
  IconFinanzas,
  IconAdministracion,
  IconChevronDown,
} from "../icons/Icons";
import { useAuth } from "../../context/AuthContext";
import { GRUPOS_MENU, enSecciones, gruposVisibles, hrefDe, itemActual } from "../../utils/menuLateral";

const ICONOS = {
  dashboard: IconDashboard,
  operaciones: IconOperaciones,
  personas: IconRrhh,
  finanzas: IconFinanzas,
  administracion: IconAdministracion,
};

/* Menú lateral en acordeón (AppShell, también en el panel deslizante de
   tablet y celular). Cada enlace lleva a la página y a la pestaña que ya
   lee de la URL (?tab=… o, en EPP, ?vista=…); la primera pestaña de cada
   página va sin parámetro, igual que la escribe la propia página.

   Clases gancho (sin estilo propio):
   - nav: los enlaces (`.nav a`) y los botones de grupo
     (`.nav-grupo-boton`) llegan a 44 px táctiles (responsive.css);
   - nav-grupo-panel y nav-grupo-flecha: sin movimiento con movimiento
     reducido (motion.css); queda el fundido;
   - el anillo de foco de los enlaces y botones del menú es el de foco.css
     (`.sidebar :is(a, button):focus-visible`: claro, por dentro). */

// Fila del menú: la de antes. El borde izquierdo transparente sostiene la
// posición del texto.
const FILA = `flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-[14px] font-medium [border-left:3px_solid_transparent]
  [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:flex-none`;
const ACTIVO = "[background:var(--nav-activo)] text-on-accent";
const INACTIVO = `text-on-ink-soft hover:[background:color-mix(in_srgb,var(--on-ink)_8%,transparent)] hover:text-on-ink
  [transition:background-color_var(--duracion-1)_var(--curva-estandar),color_var(--duracion-1)_var(--curva-estandar)]`;
// Botón de grupo: como una fila, sin borde ni fondo de botón. Con la página
// actual dentro y el grupo cerrado, el texto queda claro (no azul: el azul
// lo tiene solo la subsección actual).
const BOTON_GRUPO = `nav-grupo-boton ${FILA} [background:none] [border-top:none] [border-right:none] [border-bottom:none] cursor-pointer`;
const GRUPO_CON_ACTUAL = "text-on-ink";
const FLECHA = `nav-grupo-flecha ml-auto [transition:transform_var(--duracion-3)_var(--curva-salida)]`;
const FLECHA_ABIERTA = "[transform:rotate(180deg)]";
// Panel: se abre con grid-template-rows (0fr → 1fr) y un fundido; cerrado
// queda `inert` (fuera del Tab y de los lectores de pantalla).
const PANEL = `nav-grupo-panel grid [transition:grid-template-rows_var(--duracion-3)_var(--curva-salida)]`;
const PANEL_INTERIOR = "min-h-0 overflow-hidden [transition:opacity_var(--duracion-3)_var(--curva-salida)]";
// Subsección: sangría hasta el texto del grupo (3 px de borde + 12 de
// padding + 18 del ícono + 12 de separación = 45 px).
const SUBFILA = `flex items-center rounded py-2 pr-3 pl-[45px] text-[13.5px] font-medium [border-left:3px_solid_transparent]`;
// Rótulo de sección (RRHH / Entrega de EPP): sin borde, así que suma los
// 3 px para quedar alineado con el texto de las subsecciones.
const SECCION = "m-0 pt-2 pr-3 pb-1 pl-[48px] text-[11px] font-semibold tracking-[0.06em] text-on-ink-muted uppercase";

// Flechas ↑/↓, Inicio y Fin entre los enlaces y botones visibles del menú
// (los de un grupo cerrado están en un panel inert y no cuentan).
function moverFoco(e) {
  const teclas = ["ArrowDown", "ArrowUp", "Home", "End"];
  if (!teclas.includes(e.key)) return;
  const enfocables = [...e.currentTarget.querySelectorAll("a, button")].filter((el) => !el.closest("[inert]"));
  const i = enfocables.indexOf(document.activeElement);
  if (i === -1) return;
  e.preventDefault();
  const n = enfocables.length;
  const destino = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
  enfocables[destino].focus();
}

export default function MenuLateral({ onNavegar }) {
  const { usuario, tieneAcceso } = useAuth();
  const { pathname, search } = useLocation();
  // Solo experiencia visual: el backend vuelve a validar cada permiso.
  const grupos = gruposVisibles(GRUPOS_MENU, { tieneAcceso, esSuperAdmin: !!usuario?.esSuperAdmin });
  const actual = itemActual(grupos, pathname, search);
  const grupoActual = grupos.find((g) => g.items.includes(actual))?.id ?? null;
  // Un solo grupo abierto; al cargar, el de la página actual. AppShell se
  // vuelve a montar con cada página, así que esto se recalcula al navegar.
  const [abierto, setAbierto] = useState(grupoActual);

  function clase(activo) {
    return activo ? ACTIVO : INACTIVO;
  }

  return (
    <nav className="nav flex flex-1 flex-col gap-0.5 px-3 py-4" aria-label="Menú principal" onKeyDown={moverFoco}>
      {grupos.map((g) => {
        const Icon = ICONOS[g.id];
        // Un solo elemento visible: enlace simple, con el nombre del grupo.
        if (g.items.length === 1) {
          const item = g.items[0];
          const esActual = item === actual;
          return (
            <Link key={g.id} to={hrefDe(item)} className={`${FILA} ${clase(esActual)}`} aria-current={esActual ? "page" : undefined} onClick={onNavegar}>
              <Icon />
              {g.texto}
            </Link>
          );
        }
        const estaAbierto = abierto === g.id;
        const idPanel = `menu-grupo-${g.id}`;
        return (
          <div key={g.id}>
            <button
              type="button"
              className={`${BOTON_GRUPO} ${INACTIVO} ${g.id === grupoActual ? GRUPO_CON_ACTUAL : ""}`}
              aria-expanded={estaAbierto}
              aria-controls={idPanel}
              onClick={() => setAbierto(estaAbierto ? null : g.id)}
            >
              <Icon />
              {g.texto}
              <IconChevronDown className={`${FLECHA} ${estaAbierto ? FLECHA_ABIERTA : ""}`} />
            </button>
            <div id={idPanel} className={`${PANEL} ${estaAbierto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`} inert={!estaAbierto}>
              <div className={`${PANEL_INTERIOR} ${estaAbierto ? "opacity-100" : "opacity-0"}`}>
                {enSecciones(g.items).map((s) => (
                  <div key={s.texto ?? "todo"} role={s.texto ? "group" : undefined} aria-labelledby={s.texto ? `${idPanel}-${s.items[0].valor}` : undefined}>
                    {s.texto && (
                      <p className={SECCION} id={`${idPanel}-${s.items[0].valor}`}>
                        {s.texto}
                      </p>
                    )}
                    <ul className="m-0 flex list-none flex-col gap-0.5 p-0 pt-0.5">
                      {s.items.map((item) => {
                        const esActual = item === actual;
                        return (
                          <li key={item.valor}>
                            <Link to={hrefDe(item)} className={`${SUBFILA} ${clase(esActual)}`} aria-current={esActual ? "page" : undefined} onClick={onNavegar}>
                              {item.texto}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
