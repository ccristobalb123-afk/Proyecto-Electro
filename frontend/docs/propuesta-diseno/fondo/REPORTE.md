# Fondo de la zona de contenido — propuesta

Sin aplicar: `tokens.css` y la app no cambiaron. Para las pruebas se sobrescribió
`--paper` (el token del fondo) solo en el navegador de pruebas, sobre una copia de la
base restaurada del respaldo del 04/11/2026 08:44. Las tarjetas siguen blancas.

Capturas: `dashboard-{actual,a,b,c}-{1280,360}.png` y `equipos-{actual,a,b,c}-{1280,360}.png`.
Las de Equipos están cortadas a 2400 px de alto.

## Las tres intensidades

Azul grisáceo de la familia del navy del menú (tono 220°).

| | Hex | Tono · saturación · luminosidad | Tarjeta blanca contra el fondo |
|---|---|---|---|
| Hoy | `#f5f8fa` | 204° · 33 % · 97 % | 1.07:1 |
| **A · suave** | **`#eaeef6`** | 220° · 38 % · 94 % | 1.16:1 |
| **B · media** | **`#dce2ef`** | 220° · 36 % · 90 % | 1.30:1 |
| **C · marcada** | **`#cfd7e7`** | 220° · 34 % · 86 % | 1.45:1 |

- **Separación de las tarjetas:** A ya se nota; con B y C las tarjetas se ven
  claramente apoyadas en el fondo.
- **Barra superior blanca:** se ve bien con las tres y la dejé blanca. Con B y C
  enmarca más la pantalla (queda como una tarjeta más arriba).

## Qué más cambia, porque usa el mismo token

`--paper` no es solo el fondo de la página: lo usan unos 37 elementos dentro de las
zonas blancas, que toman el mismo azul grisáceo. Los que se ven en las capturas:

- el pie gris de las tarjetas de equipo, de usuarios (Administración) y de finanzas;
- el buscador de la barra superior y el botón de la campana;
- los cuadros redondos de íconos y las iniciales del Dashboard y de RRHH;
- los encabezados de las tablas.

Con A apenas se nota. Con C el pie de las tarjetas queda como una franja bastante
teñida. Si quieres el fondo marcado pero esos elementos claros, la salida es un token
nuevo solo para el fondo de la página (por ejemplo `--fondo-pagina`, usado en `body`),
y `--paper` queda como está.

## Contrastes medidos

Medidos en el navegador, sobre Dashboard, RRHH, Operaciones (Equipos, Vehículos y
Asignaciones), Finanzas y Administración, más los estados vacíos de RRHH, Equipos y
Finanzas.

**Textos que quedan directamente sobre el fondo** (mínimo AA 4.5):

| Texto | Token | Hoy | A | B | C |
|---|---|---|---|---|---|
| Títulos de sección (categorías de equipos), título del estado vacío | `--text` | 17.87 | 16.39 | 14.67 | 13.18 |
| Descripción del estado vacío | `--muted` | 6.85 | 6.29 | 5.63 | 5.06 |

**Textos sobre los otros elementos que usan `--paper`** (encabezados de tabla, pie de
tarjetas, contadores, iniciales): son `--muted` o `--text`, con los mismos valores de la
tabla anterior. Todos pasan.

**Bordes visibles sobre el fondo:**

| Borde | Token | Hoy | A | B | C | Mínimo |
|---|---|---|---|---|---|---|
| Campos de filtro: buscador y combos de RRHH y Operaciones | `--border-control` `#7b8698` | 3.45 | 3.17 | **2.83** | **2.55** | 3 |
| Tarjetas, contenedor de pestañas, contador de categoría | `--border` `#e3e6e8` | 1.18 | 1.08 | 1.04 | 1.15 | — (decorativo) |

**Por debajo de AA:** el borde de los campos de filtro en B y C. Habría que oscurecer
`--border-control` (mismo tono, solo más oscuro):

- con B: `#7b8698` → **`#747f92`** (3.11:1 sobre el fondo, 4.04:1 sobre blanco);
- con C: `#7b8698` → **`#6b7789`** (3.14:1 sobre el fondo, 4.54:1 sobre blanco).

Ese token también es el borde de todos los campos de los formularios y el borde de 2 px
de las tarjetas de equipo y de vehículo: se verían un poco más oscuros. Con A no hace
falta cambiar nada.

**Textos que hoy no están sobre el fondo** pero bajarían de AA si alguna vez se ponen
ahí:

| Token | Hoy | A | B | C |
|---|---|---|---|---|
| `--muted-2` | 5.33 | 4.89 | 4.37 | 3.93 |
| `--link` | 4.91 | 4.51 | 4.03 | 3.62 |

Sin ajuste, en B y C no hay que poner textos `--muted-2` ni enlaces directamente sobre el
fondo. Si se quisiera, habría que oscurecer esos tokens.

## Recomendación

**B (`#dce2ef`) con `--border-control` en `#747f92`**: las tarjetas se separan bien, el pie
de las tarjetas no queda pesado y solo hay que tocar un token más. Si prefieres no cambiar
ningún otro token, **A** cumple AA tal cual, aunque separa menos.
