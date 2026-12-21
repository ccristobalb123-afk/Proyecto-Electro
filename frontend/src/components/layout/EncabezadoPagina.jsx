import { useLocation, useNavigate } from "react-router-dom";
import { IconChevronDown } from "../icons/Icons";
import MenuAcciones from "../shared/MenuAcciones";
import { useAuth } from "../../context/AuthContext";
import { GRUPOS_MENU, encabezadoDe, gruposVisibles, hrefDe } from "../../utils/menuLateral";

/* Encabezado de cada página, en la barra de arriba (AppShell). En las
   páginas con subsecciones reemplaza a la barra de pestañas: el título
   (h1) es la subsección actual y el grupo va encima, en pequeño
   («Operaciones» / «Vehículos»). Grupos, subsecciones y permisos salen de
   utils/menuLateral.js, igual que el menú lateral.

   Escritorio (≥961 px, menú lateral a la vista): solo el título. Tablet y
   celular (menú en la hamburguesa): el título es además un botón con «▾»
   que abre las subsecciones hermanas que el usuario puede ver
   (MenuAcciones: role="menu", flechas, Escape devuelve el foco), salvo que
   haya una sola. Elegir una llama al cambio de pestaña de la página
   (`onCambiar`: el mismo de las pestañas de antes, que escribe la URL y
   conserva los filtros igual que ellas); sin él, se navega al enlace.

   Clase gancho: titulo-selector (44 px táctiles, responsive.css). El
   anillo de foco es el global de foco.css; el h1 no recorta (sin
   overflow) para que se vea entero: recorta el texto del botón. */

const GRUPO = "m-0 truncate text-[11px] leading-[1.3] font-semibold tracking-[0.06em] text-muted uppercase";
const TITULO = "m-0 min-w-0 font-display text-[16px] leading-[1.3] font-semibold";
const SELECTOR = `titulo-selector inline-flex max-w-full cursor-pointer items-center gap-1 rounded-sm [border:none] [background:none] p-0
  font-display text-[16px] leading-[1.3] font-semibold text-text [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted`;

export default function EncabezadoPagina({ titulo, onCambiar }) {
  const { usuario, tieneAcceso } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const grupos = gruposVisibles(GRUPOS_MENU, { tieneAcceso, esSuperAdmin: !!usuario?.esSuperAdmin });
  const e = encabezadoDe(grupos, pathname, search);

  if (!e) return <h1 className={`${TITULO} truncate`}>{titulo}</h1>;

  function elegir(item) {
    if (item === e.actual) return;
    if (onCambiar) onCambiar(item.valor);
    else navigate(hrefDe(item));
  }

  return (
    <div className="flex min-w-0 flex-col">
      <p className={GRUPO}>{e.grupo}</p>
      <h1 className={TITULO}>
        {e.hermanos.length > 1 ? (
          <>
            <span className="block truncate max-lg:hidden">{e.titulo}</span>
            <span className="hidden max-lg:contents">
              <MenuAcciones
                claseBoton={SELECTOR}
                alinear="inicio"
                opciones={e.hermanos.map((item) => ({ texto: item.texto, marcada: item === e.actual, onSelect: () => elegir(item) }))}
              >
                <span className="truncate">{e.titulo}</span>
                <IconChevronDown />
              </MenuAcciones>
            </span>
          </>
        ) : (
          <span className="block truncate">{e.titulo}</span>
        )}
      </h1>
    </div>
  );
}
