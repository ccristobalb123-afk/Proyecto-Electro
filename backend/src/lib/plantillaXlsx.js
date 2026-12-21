// ============================================================
// Rellenar una plantilla .xlsx oficial sin reescribirla.
//
// Un .xlsx es un .zip de archivos XML. En vez de cargarlo en una librería
// de hojas de cálculo (que lo vuelve a escribir a su manera y puede perder
// detalles: texto enriquecido, logo, configuración de impresión), acá se
// abre el .zip con jszip y se tocan SOLO los valores de las celdas pedidas.
// Todo lo demás —estilos, celdas combinadas, alto de filas, ancho de
// columnas, logo, textos legales, márgenes y área de impresión— queda tal
// cual está en la plantilla.
//
// Alcance (a propósito, el justo para los formatos de Activo360):
//   - Plantillas de UNA hoja. La hoja se copia tantas veces como hojas
//     pida el resultado; cada copia lleva su logo (si se pide) y su propia
//     área de impresión.
//   - Celdas de texto (se escriben como texto en línea, con tildes, ñ,
//     saltos de línea y caracteres especiales escapados), número o vacías.
//   - No calcula fórmulas ni toca estilos.
//
// Las pruebas (plantillaXlsx.test.js) comparan el resultado con la
// plantilla parte por parte.
// ============================================================
import JSZip from "jszip";

const RUTA_LIBRO = "xl/workbook.xml";
const RUTA_RELS_LIBRO = "xl/_rels/workbook.xml.rels";
const RUTA_TIPOS = "[Content_Types].xml";
const RUTA_APP = "docProps/app.xml";
const RUTA_TEXTOS = "xl/sharedStrings.xml";

const TIPO_HOJA = "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";
const TIPO_DIBUJO = "application/vnd.openxmlformats-officedocument.drawing+xml";
const REL_HOJA = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet";
const REL_DIBUJO = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing";

// ---------- Nombres de hoja ----------

/** Lo que Excel no acepta en el nombre de una hoja. */
const NOMBRE_PROHIBIDO = /[:\\/?*[\]]/g;
export const MAX_NOMBRE_HOJA = 31;

/**
 * Nombre de hoja válido y único (sin distinguir mayúsculas, como Excel):
 * quita los caracteres prohibidos, recorta a 31 y, si ya existe, agrega
 * " (2)", " (3)"… sin pasarse de 31. `usados` es un Set que se actualiza.
 */
export function nombreDeHoja(base, usados) {
  let limpio = String(base ?? "")
    .replace(NOMBRE_PROHIBIDO, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^'+|'+$/g, "")
    .trim();
  if (!limpio) limpio = "Hoja";
  let nombre = limpio.slice(0, MAX_NOMBRE_HOJA).trim();
  for (let n = 2; usados.has(nombre.toLowerCase()); n++) {
    const sufijo = ` (${n})`;
    nombre = limpio.slice(0, MAX_NOMBRE_HOJA - sufijo.length).trim() + sufijo;
  }
  usados.add(nombre.toLowerCase());
  return nombre;
}

// ---------- XML ----------

// Caracteres que XML 1.0 no admite (control salvo tab, salto y retorno).
// eslint-disable-next-line no-control-regex
const CONTROL_INVALIDO = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function escaparXml(texto) {
  return String(texto)
    .replace(CONTROL_INVALIDO, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function desescaparXml(texto) {
  return texto
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

/** "AB12" → { col: 28, fila: 12 }. */
export function partesDeCelda(ref) {
  const m = /^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(ref);
  if (!m) throw new RangeError(`Referencia de celda inválida: ${ref}`);
  let col = 0;
  for (const c of m[1]) col = col * 26 + (c.charCodeAt(0) - 64);
  return { col, fila: Number(m[2]) };
}

// Una celda: <c r="A1" .../> o <c r="A1" ...>…</c>.
const RE_CELDA = (ref) => new RegExp(`<c r="${ref}"(?=[\\s>/])([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`);
const RE_FILA = (n) => new RegExp(`<row r="${n}"(?=[\\s>/])[^>]*?(?:/>|>[\\s\\S]*?</row>)`);

/** Atributos de una celda sin el tipo (t="…"): se conserva el estilo s="…". */
function atributosSinTipo(atributos) {
  return atributos.replace(/\s+t="[^"]*"/, "");
}

function xmlDeCelda(ref, atributos, valor) {
  const attrs = atributosSinTipo(atributos);
  if (valor === null || valor === undefined || valor === "") return `<c r="${ref}"${attrs}/>`;
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new RangeError(`Número inválido en ${ref}`);
    return `<c r="${ref}"${attrs}><v>${valor}</v></c>`;
  }
  return `<c r="${ref}"${attrs} t="inlineStr"><is><t xml:space="preserve">${escaparXml(valor)}</t></is></c>`;
}

/**
 * Escribe una celda en el XML de una hoja. Si la celda no existe, la crea
 * en su fila (en orden de columna) y, si la fila no existe, la crea en
 * orden. Devuelve el XML nuevo.
 */
export function escribirCelda(xmlHoja, ref, valor) {
  const re = RE_CELDA(ref);
  const m = re.exec(xmlHoja);
  if (m) return xmlHoja.slice(0, m.index) + xmlDeCelda(ref, m[1], valor) + xmlHoja.slice(m.index + m[0].length);

  const { col, fila } = partesDeCelda(ref);
  const nueva = xmlDeCelda(ref, "", valor);
  const mf = RE_FILA(fila).exec(xmlHoja);
  if (mf) {
    const filaXml = mf[0];
    let filaNueva;
    if (filaXml.endsWith("/>")) {
      filaNueva = `${filaXml.slice(0, -2)}>${nueva}</row>`;
    } else {
      // Antes de la primera celda con columna mayor; si no hay, al final.
      const celdas = [...filaXml.matchAll(/<c r="([A-Z]+)\d+"/g)];
      const siguiente = celdas.find((c) => partesDeCelda(`${c[1]}${fila}`).col > col);
      filaNueva = siguiente
        ? filaXml.slice(0, siguiente.index) + nueva + filaXml.slice(siguiente.index)
        : filaXml.replace(/<\/row>$/, `${nueva}</row>`);
    }
    return xmlHoja.slice(0, mf.index) + filaNueva + xmlHoja.slice(mf.index + filaXml.length);
  }

  const filaNueva = `<row r="${fila}">${nueva}</row>`;
  const filas = [...xmlHoja.matchAll(/<row r="(\d+)"/g)];
  const despues = filas.find((f) => Number(f[1]) > fila);
  if (despues) return xmlHoja.slice(0, despues.index) + filaNueva + xmlHoja.slice(despues.index);
  if (xmlHoja.includes("<sheetData/>")) return xmlHoja.replace("<sheetData/>", `<sheetData>${filaNueva}</sheetData>`);
  return xmlHoja.replace("</sheetData>", `${filaNueva}</sheetData>`);
}

/** Texto de los <t> de un <si> o <is> (texto enriquecido: todas sus partes). */
function textoDeNodo(xml) {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)].map((m) => desescaparXml(m[1] ?? "")).join("");
}

// ---------- Plantilla ----------

/**
 * Abre una plantilla de una hoja.
 * @param {Buffer|Uint8Array} buffer
 */
export async function abrirPlantilla(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const leer = async (ruta) => {
    const f = zip.file(ruta);
    if (!f) throw new Error(`La plantilla no tiene ${ruta}`);
    return f.async("string");
  };

  const libro = await leer(RUTA_LIBRO);
  const relsLibro = await leer(RUTA_RELS_LIBRO);
  const hojas = [...libro.matchAll(/<sheet\s[^>]*\/>/g)];
  if (hojas.length !== 1) throw new Error(`La plantilla debe tener una sola hoja (tiene ${hojas.length}).`);
  const nombreHoja = desescaparXml(/name="([^"]*)"/.exec(hojas[0][0])[1]);
  const ridHoja = /r:id="([^"]*)"/.exec(hojas[0][0])[1];
  const relHoja = new RegExp(`<Relationship [^>]*Id="${ridHoja}"[^>]*/>`).exec(relsLibro)[0];
  const rutaHoja = `xl/${/Target="([^"]*)"/.exec(relHoja)[1].replace(/^\/?xl\//, "")}`;
  const rutaRelsHoja = rutaHoja.replace(/([^/]+)$/, "_rels/$1.rels");
  const xmlHoja = await leer(rutaHoja);
  const relsHoja = zip.file(rutaRelsHoja) ? await zip.file(rutaRelsHoja).async("string") : null;
  const textosXml = zip.file(RUTA_TEXTOS) ? await zip.file(RUTA_TEXTOS).async("string") : null;
  const textos = textosXml ? [...textosXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDeNodo(m[1])) : [];

  return {
    zip,
    nombreHoja,
    rutaHoja,
    rutaRelsHoja,
    xmlHoja,
    relsHoja,
    textos,
    /** Texto o número que tiene una celda en la plantilla ("" si está vacía). */
    valor(ref) {
      const m = RE_CELDA(ref).exec(xmlHoja);
      if (!m || m[2] === undefined) return "";
      const tipo = /\st="([^"]*)"/.exec(m[1])?.[1];
      if (tipo === "s") return textos[Number(/<v>(\d+)<\/v>/.exec(m[2])[1])];
      if (tipo === "inlineStr") return textoDeNodo(m[2]);
      const v = /<v>([\s\S]*?)<\/v>/.exec(m[2]);
      if (!v) return "";
      return tipo === "str" ? desescaparXml(v[1]) : Number(v[1]);
    },
  };
}

/**
 * Genera el .xlsx final: una hoja por elemento de `hojas`, todas copias de
 * la hoja de la plantilla.
 * @param {Awaited<ReturnType<typeof abrirPlantilla>>} plantilla
 * @param {Array<{nombre: string, celdas: Record<string, string|number|null>, sinImagenes?: boolean}>} hojas
 * @returns {Promise<Buffer>}
 */
export async function generarLibro(plantilla, hojas) {
  if (!Array.isArray(hojas) || hojas.length === 0) throw new RangeError("Debe haber al menos una hoja.");
  const usados = new Set();
  const nombres = hojas.map((h) => nombreDeHoja(h.nombre, usados));

  // Se trabaja sobre una copia del .zip: la plantilla abierta se puede reusar.
  const zip = await JSZip.loadAsync(await plantilla.zip.generateAsync({ type: "uint8array" }));
  const leer = (ruta) => zip.file(ruta).async("string");

  // Partes ligadas a la hoja (dibujo con el logo, configuración de la
  // impresora): se copian con un número propio para cada hoja.
  const relsHoja = plantilla.relsHoja ?? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  const relacionadas = [...relsHoja.matchAll(/<Relationship\s[^>]*\/>/g)].map((m) => {
    const rel = m[0];
    const destino = /Target="([^"]*)"/.exec(rel)[1];
    const ruta = new URL(destino, `http://x/${plantilla.rutaHoja}`).pathname.slice(1);
    return { rel, id: /Id="([^"]*)"/.exec(rel)[1], tipo: /Type="([^"]*)"/.exec(rel)[1], destino, ruta };
  });
  const contenidoRelacionado = new Map();
  for (const r of relacionadas) {
    if (!zip.file(r.ruta)) continue;
    contenidoRelacionado.set(r.ruta, await zip.file(r.ruta).async("uint8array"));
    const relsDeParte = r.ruta.replace(/([^/]+)$/, "_rels/$1.rels");
    if (zip.file(relsDeParte)) contenidoRelacionado.set(relsDeParte, await zip.file(relsDeParte).async("uint8array"));
  }

  // Se quitan la hoja original y sus partes; se escriben de nuevo abajo.
  zip.remove(plantilla.rutaHoja);
  zip.remove(plantilla.rutaRelsHoja);
  for (const ruta of contenidoRelacionado.keys()) zip.remove(ruta);

  const numerada = (ruta, i) => ruta.replace(/(\d*)(\.[a-z]+)$/i, `${i}$2`);
  const partesNuevas = []; // [{ ruta, tipoContenido }]
  let referenciasTexto = 0;

  for (let i = 0; i < hojas.length; i++) {
    const n = i + 1;
    const hoja = hojas[i];
    let xml = plantilla.xmlHoja;
    for (const [ref, valor] of Object.entries(hoja.celdas || {})) xml = escribirCelda(xml, ref, valor);
    // Solo la primera hoja queda elegida al abrir el archivo.
    if (i > 0) xml = xml.replace(/\stabSelected="1"/, "");

    let rels = relsHoja;
    for (const r of relacionadas) {
      if (!contenidoRelacionado.has(r.ruta)) continue;
      if (hoja.sinImagenes && r.tipo === REL_DIBUJO) {
        rels = rels.replace(r.rel, "");
        xml = xml.replace(new RegExp(`<drawing r:id="${r.id}"\\s*/>`), "");
        continue;
      }
      const rutaNueva = numerada(r.ruta, n);
      zip.file(rutaNueva, contenidoRelacionado.get(r.ruta));
      const relsDeParte = r.ruta.replace(/([^/]+)$/, "_rels/$1.rels");
      if (contenidoRelacionado.has(relsDeParte)) zip.file(rutaNueva.replace(/([^/]+)$/, "_rels/$1.rels"), contenidoRelacionado.get(relsDeParte));
      rels = rels.replace(r.rel, r.rel.replace(`Target="${r.destino}"`, `Target="${numerada(r.destino, n)}"`));
      if (r.tipo === REL_DIBUJO) partesNuevas.push({ ruta: rutaNueva, tipoContenido: TIPO_DIBUJO });
    }

    const rutaHoja = numerada(plantilla.rutaHoja, n);
    referenciasTexto += (xml.match(/\st="s"/g) || []).length;
    zip.file(rutaHoja, xml);
    if (/<Relationship\s/.test(rels)) zip.file(rutaHoja.replace(/([^/]+)$/, "_rels/$1.rels"), rels);
    partesNuevas.push({ ruta: rutaHoja, tipoContenido: TIPO_HOJA, hoja: true });
  }

  // Si ninguna hoja lleva el dibujo, sus imágenes no las usa nadie: se
  // quitan del paquete (una parte huérfana puede hacer protestar a Excel).
  if (hojas.every((h) => h.sinImagenes)) {
    for (const r of relacionadas.filter((x) => x.tipo === REL_DIBUJO)) {
      const relsDeParte = r.ruta.replace(/([^/]+)$/, "_rels/$1.rels");
      if (!contenidoRelacionado.has(relsDeParte)) continue;
      const xmlRels = new TextDecoder().decode(contenidoRelacionado.get(relsDeParte));
      for (const [, destino] of xmlRels.matchAll(/Target="([^"]*)"/g)) {
        zip.remove(new URL(destino, `http://x/${r.ruta}`).pathname.slice(1));
      }
    }
  }

  // ---- workbook.xml: la lista de hojas y sus nombres definidos ----
  let libro = await leer(RUTA_LIBRO);
  const hojaOriginal = /<sheet\s[^>]*\/>/.exec(libro)[0];
  const ridOriginal = /r:id="([^"]*)"/.exec(hojaOriginal)[1];
  const rutaRelativa = (ruta) => ruta.replace(/^xl\//, "");
  libro = libro.replace(
    /<sheets>[\s\S]*?<\/sheets>/,
    `<sheets>${nombres.map((nombre, i) => `<sheet name="${escaparXml(nombre)}" sheetId="${i + 1}" r:id="rIdHoja${i + 1}"/>`).join("")}</sheets>`
  );
  // Área de impresión (y cualquier nombre local de la hoja): uno por hoja.
  const definidos = [...libro.matchAll(/<definedName\s[^>]*localSheetId="0"[^>]*>[\s\S]*?<\/definedName>/g)].map((m) => m[0]);
  if (definidos.length) {
    const refHojaOriginal = new RegExp(`'?${plantilla.nombreHoja.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}'?!`, "g");
    const nuevos = nombres
      .flatMap((nombre, i) =>
        definidos.map((d) => d.replace('localSheetId="0"', `localSheetId="${i}"`).replace(refHojaOriginal, `'${escaparXml(nombre.replace(/'/g, "''"))}'!`))
      )
      .join("");
    for (const d of definidos) libro = libro.replace(d, "");
    libro = libro.replace(/<definedNames>/, `<definedNames>${nuevos}`);
  }
  zip.file(RUTA_LIBRO, libro);

  let relsLibro = await leer(RUTA_RELS_LIBRO);
  relsLibro = relsLibro.replace(new RegExp(`<Relationship [^>]*Id="${ridOriginal}"[^>]*/>`), "");
  relsLibro = relsLibro.replace(
    "</Relationships>",
    partesNuevas
      .filter((p) => p.hoja)
      .map((p, i) => `<Relationship Id="rIdHoja${i + 1}" Type="${REL_HOJA}" Target="${rutaRelativa(p.ruta)}"/>`)
      .join("") + "</Relationships>"
  );
  zip.file(RUTA_RELS_LIBRO, relsLibro);

  // ---- [Content_Types].xml ----
  let tipos = await leer(RUTA_TIPOS);
  tipos = tipos.replace(new RegExp(`<Override PartName="[^"]*" ContentType="(?:${TIPO_HOJA}|${TIPO_DIBUJO})"/>`.replace(/\+/g, "\\+"), "g"), "");
  tipos = tipos.replace("</Types>", partesNuevas.map((p) => `<Override PartName="/${p.ruta}" ContentType="${p.tipoContenido}"/>`).join("") + "</Types>");
  zip.file(RUTA_TIPOS, tipos);

  // ---- docProps/app.xml: nombres de las hojas (lo muestra el explorador de archivos) ----
  if (zip.file(RUTA_APP)) {
    let app = await leer(RUTA_APP);
    const titulos = /<TitlesOfParts><vt:vector size="(\d+)" baseType="lpstr">([\s\S]*?)<\/vt:vector><\/TitlesOfParts>/.exec(app);
    const pares = /(<vt:lpstr>[^<]*<\/vt:lpstr><\/vt:variant><vt:variant><vt:i4>)(\d+)(<\/vt:i4>)/.exec(app);
    if (titulos && pares) {
      const partes = [...titulos[2].matchAll(/<vt:lpstr>([\s\S]*?)<\/vt:lpstr>/g)].map((m) => m[1]);
      const cantidadHojas = Number(pares[2]);
      const otros = partes.slice(cantidadHojas);
      const nuevosOtros = otros.length ? nombres.flatMap((nombre) => otros.map((o) => o.replace(/^[^!]*!/, `${escaparXml(nombre)}!`))) : [];
      const lista = [...nombres.map(escaparXml), ...nuevosOtros];
      app = app.replace(titulos[0], `<TitlesOfParts><vt:vector size="${lista.length}" baseType="lpstr">${lista.map((t) => `<vt:lpstr>${t}</vt:lpstr>`).join("")}</vt:vector></TitlesOfParts>`);
      app = app.replace(pares[0], `${pares[1]}${nombres.length}${pares[3]}`);
      // "Rangos con nombre": la cantidad sigue a la de títulos extra.
      app = app.replace(/(<vt:lpstr>Rangos con nombre<\/vt:lpstr><\/vt:variant><vt:variant><vt:i4>)\d+(<\/vt:i4>)/, `$1${nuevosOtros.length}$2`);
      zip.file(RUTA_APP, app);
    }
  }

  // ---- sharedStrings.xml: "count" = celdas que usan la tabla de textos ----
  if (zip.file(RUTA_TEXTOS)) {
    const textos = await leer(RUTA_TEXTOS);
    zip.file(RUTA_TEXTOS, textos.replace(/(<sst\b[^>]*\scount=")\d+(")/, `$1${referenciasTexto}$2`));
  }

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
}
