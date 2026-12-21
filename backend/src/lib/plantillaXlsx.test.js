// Pruebas del manejo de .xlsx (lib/plantillaXlsx.js) y del kardex de EPP
// (lib/kardexEpp.js) contra la plantilla oficial real
// (plantillas/PP-SST-F-045.xlsx): el resultado se abre de nuevo y se
// compara con la plantilla parte por parte.
// Correr: npm test (en backend/)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import JSZip from "jszip";
import { abrirPlantilla, generarLibro, escribirCelda, nombreDeHoja, escaparXml } from "./plantillaXlsx.js";
import { armarHojas, FILAS_POR_HOJA, RUTA_PLANTILLA_BASE, RUC_PLANTILLA_BASE, RAZON_SOCIAL_EN_TEXTO_LEGAL, fechaFormato } from "./kardexEpp.js";

const BUFFER = fs.readFileSync(RUTA_PLANTILLA_BASE);

// ---------- Ayudantes de lectura ----------

async function abrir(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const texto = (ruta) => zip.file(ruta)?.async("string");
  const textos = [...((await texto("xl/sharedStrings.xml")) || "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    [...m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")
  );
  return { zip, texto, textos };
}

function desescapar(t) {
  return t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

/** Valor de una celda en el XML de una hoja (texto, número o ""). */
function celda(xml, ref, textos) {
  const m = new RegExp(`<c r="${ref}"(?=[\\s>/])([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`).exec(xml);
  if (!m || !m[2]) return "";
  const tipo = /\st="([^"]*)"/.exec(m[1])?.[1];
  if (tipo === "s") return textos[Number(/<v>(\d+)<\/v>/.exec(m[2])[1])];
  if (tipo === "inlineStr") return desescapar(/<t[^>]*>([\s\S]*?)<\/t>/.exec(m[2])[1]);
  return Number(/<v>([\s\S]*?)<\/v>/.exec(m[2])[1]);
}

function estilo(xml, ref) {
  return /\ss="(\d+)"/.exec(new RegExp(`<c r="${ref}"[^>]*`).exec(xml)[0])?.[1];
}

/** El XML de la hoja con las celdas indicadas vaciadas (sin valor ni tipo; estilo igual). */
function sinCeldas(xml, refs) {
  let r = xml;
  for (const ref of refs) {
    r = r.replace(new RegExp(`<c r="${ref}"(?=[\\s>/])([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`), (_, a) => `<c r="${ref}"${a.replace(/\s+t="[^"]*"/, "")}/>`);
  }
  return r;
}

const PARTES_QUE_CAMBIAN = /^(xl\/worksheets\/|xl\/drawings\/|xl\/printerSettings\/|xl\/workbook\.xml|xl\/_rels\/workbook\.xml\.rels|\[Content_Types\]\.xml|docProps\/app\.xml|xl\/sharedStrings\.xml)/;

// ---------- Nombres de hoja y escape ----------

test("nombreDeHoja: sin caracteres prohibidos, 31 como máximo y únicos sin distinguir mayúsculas", () => {
  const usados = new Set();
  assert.equal(nombreDeHoja("Casco", usados), "Casco");
  assert.equal(nombreDeHoja("casco", usados), "casco (2)");
  assert.equal(nombreDeHoja("CASCO", usados), "CASCO (3)");
  assert.equal(nombreDeHoja("Lentes [UV]: claros/oscuros?*", usados), "Lentes UV claros oscuros");
  const largo = nombreDeHoja("Guantes de nitrilo para manipulación química", usados);
  assert.equal(largo.length, 31);
  assert.equal(nombreDeHoja("Guantes de nitrilo para manipulación química", usados).length, 31);
  assert.equal(nombreDeHoja("''", usados), "Hoja");
});

test("escaparXml: escapa lo especial y quita caracteres de control", () => {
  assert.equal(escaparXml(`a & b < c > "d"\u0001\u0007\ttab\nsalto`), "a &amp; b &lt; c &gt; &quot;d&quot;\ttab\nsalto");
});

test("escribirCelda: crea la celda en orden si no existe y la fila si falta", () => {
  const xml = '<worksheet><sheetData><row r="2"><c r="B2" s="1"/><c r="D2"/></row><row r="5"/></sheetData></worksheet>';
  let r = escribirCelda(xml, "C2", "x");
  assert.match(r, /<c r="B2" s="1"\/><c r="C2" t="inlineStr">.*<\/c><c r="D2"\/>/);
  r = escribirCelda(r, "A3", 7);
  assert.match(r, /<\/row><row r="3"><c r="A3"><v>7<\/v><\/c><\/row><row r="5"\/>/);
  r = escribirCelda(r, "B5", "y");
  assert.match(r, /<row r="5"><c r="B5" t="inlineStr">/);
  r = escribirCelda(r, "A9", "z");
  assert.match(r, /<row r="9"><c r="A9" t="inlineStr">.*<\/row><\/sheetData>/);
  assert.match(escribirCelda(r, "B2", null), /<c r="B2" s="1"\/>/);
});

// ---------- Plantilla ----------

test("abrirPlantilla: lee la hoja, los textos compartidos y los valores", async () => {
  const p = await abrirPlantilla(BUFFER);
  assert.equal(p.nombreHoja, "Hoja1");
  assert.equal(p.valor("D2"), "KARDEX DE EPPS");
  assert.equal(String(p.valor("E4")), RUC_PLANTILLA_BASE);
  assert.ok(String(p.valor("A49")).includes(RAZON_SOCIAL_EN_TEXTO_LEGAL));
  assert.match(String(p.valor("M1")), /PP-SST-F-045/);
  assert.equal(p.valor("A45"), 36);
  assert.equal(p.valor("B10"), "");
});

test("una hoja con celdas rellenas: todo lo demás queda idéntico a la plantilla", async () => {
  const p = await abrirPlantilla(BUFFER);
  const celdas = { A6: "Casco de seguridad", B10: "Pérez Ñahui, José", D10: "01234567", G10: 2, I10: "05/12/2026", M10: null };
  const salida = await generarLibro(p, [{ nombre: "Casco de seguridad", celdas }]);
  const r = await abrir(salida);
  const original = await abrir(BUFFER);

  // Las partes que no se tocan, byte a byte (estilos, tema, logo, propiedades).
  for (const ruta of Object.keys(original.zip.files)) {
    if (original.zip.files[ruta].dir || PARTES_QUE_CAMBIAN.test(ruta)) continue;
    assert.deepEqual(await r.zip.file(ruta).async("uint8array"), await original.zip.file(ruta).async("uint8array"), ruta);
  }
  // Logo, configuración de impresora y dibujo: copiados sin cambios.
  assert.deepEqual(await r.zip.file("xl/drawings/drawing1.xml").async("uint8array"), await original.zip.file("xl/drawings/drawing1.xml").async("uint8array"));
  assert.deepEqual(await r.zip.file("xl/printerSettings/printerSettings1.bin").async("uint8array"), await original.zip.file("xl/printerSettings/printerSettings1.bin").async("uint8array"));

  // La hoja: igual a la plantilla salvo las celdas escritas (mismo estilo).
  const hoja = await r.texto("xl/worksheets/sheet1.xml");
  const hojaOriginal = await original.texto("xl/worksheets/sheet1.xml");
  assert.equal(sinCeldas(hoja, Object.keys(celdas)), sinCeldas(hojaOriginal, Object.keys(celdas)));
  for (const ref of Object.keys(celdas)) assert.equal(estilo(hoja, ref), estilo(hojaOriginal, ref), `estilo de ${ref}`);
  assert.equal(celda(hoja, "A6", r.textos), "Casco de seguridad");
  assert.equal(celda(hoja, "B10", r.textos), "Pérez Ñahui, José");
  assert.equal(celda(hoja, "D10", r.textos), "01234567");
  assert.equal(celda(hoja, "G10", r.textos), 2);
  assert.equal(celda(hoja, "D2", r.textos), "KARDEX DE EPPS");

  // 133 celdas combinadas, área de impresión y página, como en la plantilla.
  assert.equal((hoja.match(/<mergeCell /g) || []).length, 133);
  const libro = await r.texto("xl/workbook.xml");
  assert.match(libro, /<sheet name="Casco de seguridad" sheetId="1" r:id="rIdHoja1"\/>/);
  assert.match(libro, /<definedName name="_xlnm.Print_Area" localSheetId="0">'Casco de seguridad'!\$A\$1:\$M\$51<\/definedName>/);
  assert.match(hoja, /<pageSetup paperSize="9" scale="55" orientation="portrait" r:id="rId1"\/>/);
});

test("caracteres especiales y tildes: se guardan y se leen igual", async () => {
  const p = await abrirPlantilla(BUFFER);
  const texto = `Ñandú & <Pérez> "comillas" 'apóstrofo' — 2ª línea\nsegunda línea · ü ç €`;
  const salida = await generarLibro(p, [{ nombre: "Ñandú & Cía", celdas: { M10: texto, B11: "  espacios  " } }]);
  const r = await abrir(salida);
  const hoja = await r.texto("xl/worksheets/sheet1.xml");
  assert.equal(celda(hoja, "M10", r.textos), texto);
  assert.equal(celda(hoja, "B11", r.textos), "  espacios  ");
  assert.match(await r.texto("xl/workbook.xml"), /<sheet name="Ñandú &amp; Cía"/);
  // Con apóstrofo en el nombre, el área de impresión lo duplica (regla de Excel).
  const otra = await abrir(await generarLibro(p, [{ nombre: "Botas d'agua", celdas: {} }]));
  assert.match(await otra.texto("xl/workbook.xml"), /'Botas d''agua'!\$A\$1:\$M\$51/);
});

test("varias hojas copiadas: cada una con su logo, su área de impresión y sus valores", async () => {
  const p = await abrirPlantilla(BUFFER);
  const salida = await generarLibro(p, [
    { nombre: "Casco", celdas: { A6: "Casco" } },
    { nombre: "Casco", celdas: { A6: "Casco", A10: 37 } },
    { nombre: "Guantes", celdas: { A6: "Guantes" } },
  ]);
  const r = await abrir(salida);
  const original = await abrir(BUFFER);
  const libro = await r.texto("xl/workbook.xml");
  assert.deepEqual([...libro.matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1]), ["Casco", "Casco (2)", "Guantes"]);
  const areas = [...libro.matchAll(/<definedName name="_xlnm.Print_Area" localSheetId="(\d)">([^<]*)<\/definedName>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(areas, [["0", "'Casco'!$A$1:$M$51"], ["1", "'Casco (2)'!$A$1:$M$51"], ["2", "'Guantes'!$A$1:$M$51"]]);

  const relsLibro = await r.texto("xl/_rels/workbook.xml.rels");
  const tipos = await r.texto("[Content_Types].xml");
  const hojaOriginal = await original.texto("xl/worksheets/sheet1.xml");
  for (const n of [1, 2, 3]) {
    assert.match(relsLibro, new RegExp(`Id="rIdHoja${n}" [^>]*Target="worksheets/sheet${n}.xml"`));
    assert.ok(tipos.includes(`<Override PartName="/xl/worksheets/sheet${n}.xml"`));
    assert.ok(tipos.includes(`<Override PartName="/xl/drawings/drawing${n}.xml"`));
    const hoja = await r.texto(`xl/worksheets/sheet${n}.xml`);
    assert.match(hoja, /<drawing r:id="rId2"\/>/);
    const rels = await r.texto(`xl/worksheets/_rels/sheet${n}.xml.rels`);
    assert.ok(rels.includes(`Target="../drawings/drawing${n}.xml"`));
    assert.ok(rels.includes(`Target="../printerSettings/printerSettings${n}.bin"`));
    assert.ok(r.zip.file(`xl/printerSettings/printerSettings${n}.bin`));
    // El dibujo de cada hoja apunta al mismo logo.
    assert.ok((await r.texto(`xl/drawings/_rels/drawing${n}.xml.rels`)).includes('Target="../media/image1.png"'));
    // Solo la primera hoja queda elegida; fuera de eso, igual a la plantilla.
    const refs = n === 2 ? ["A6", "A10"] : ["A6"];
    const esperado = sinCeldas(n === 1 ? hojaOriginal : hojaOriginal.replace(' tabSelected="1"', ""), refs);
    assert.equal(sinCeldas(hoja, refs), esperado);
  }
  assert.equal(celda(await r.texto("xl/worksheets/sheet2.xml"), "A10", r.textos), 37);
  assert.equal(celda(await r.texto("xl/worksheets/sheet3.xml"), "A6", r.textos), "Guantes");
  const app = await r.texto("docProps/app.xml");
  assert.match(app, /<vt:vector size="6" baseType="lpstr"><vt:lpstr>Casco<\/vt:lpstr><vt:lpstr>Casco \(2\)<\/vt:lpstr><vt:lpstr>Guantes<\/vt:lpstr>/);
  // count de sharedStrings = celdas que lo usan en las 3 hojas.
  const usos = (await Promise.all([1, 2, 3].map((n) => r.texto(`xl/worksheets/sheet${n}.xml`)))).reduce((a, x) => a + (x.match(/\st="s"/g) || []).length, 0);
  assert.match(await r.texto("xl/sharedStrings.xml"), new RegExp(`<sst [^>]*count="${usos}"`));
});

test("sin imágenes: la hoja no lleva el logo y la imagen sale del paquete", async () => {
  const p = await abrirPlantilla(BUFFER);
  const r = await abrir(await generarLibro(p, [{ nombre: "A", celdas: {}, sinImagenes: true }, { nombre: "B", celdas: {}, sinImagenes: true }]));
  for (const n of [1, 2]) {
    assert.doesNotMatch(await r.texto(`xl/worksheets/sheet${n}.xml`), /<drawing /);
    assert.doesNotMatch(await r.texto(`xl/worksheets/_rels/sheet${n}.xml.rels`), /drawing/);
  }
  assert.equal(r.zip.file("xl/drawings/drawing1.xml"), null);
  assert.equal(r.zip.file("xl/media/image1.png"), null);
  assert.doesNotMatch(await r.texto("[Content_Types].xml"), /drawing\+xml/);
  // La plantilla abierta no cambia: se puede volver a usar con logo.
  const conLogo = await abrir(await generarLibro(p, [{ nombre: "C", celdas: {} }]));
  assert.ok(conLogo.zip.file("xl/media/image1.png"));
});

// ---------- Kardex de EPP ----------

const EMPRESA_PP = { nombre: "Procesos Productivos SAC", razonSocial: "PROCESOS PRODUCTIVOS SAC", ruc: RUC_PLANTILLA_BASE, domicilio: "Calle Federico Villarreal 555 San Isidro", actividadEconomica: "9609-Otras" };
const OTRA = { nombre: "CorevexSAC", razonSocial: "COREVEX S.A.C.", ruc: "20100070970", domicilio: null, actividadEconomica: null };

function entregas(n) {
  return Array.from({ length: n }, (_, i) => ({
    trabajador: `Trabajador ${i + 1}`,
    dni: String(10000000 + i),
    cantidad: 1 + (i % 3),
    motivo: ["DOTACION", "RENOVACION", "REPOSICION"][i % 3],
    fechaEntrega: "2026-12-05",
    fechaRenovacion: i % 4 === 0 ? null : "2027-06-05",
    comentario: i === 0 ? "Talla L" : null,
  }));
}

test("más de 36 entregas: hojas adicionales con la misma cabecera y el ítem que sigue", () => {
  const hojas = armarHojas({
    empresa: EMPRESA_PP,
    grupos: [{ titulo: "Casco", entregas: entregas(80) }, { titulo: "Guantes", entregas: [] }],
    responsable: { nombre: "Ana Ruiz", cargo: "Supervisora SSOMA" },
    fecha: "2026-12-15",
    propia: true,
  });
  assert.equal(hojas.length, 4); // 36 + 36 + 8 de Casco, y Guantes vacío
  assert.deepEqual(hojas.map((h) => h.nombre), ["Casco", "Casco", "Casco", "Guantes"]);
  const [h1, h2, h3, h4] = hojas.map((h) => h.celdas);
  assert.equal(h1.A10, 1);
  assert.equal(h1.A45, FILAS_POR_HOJA);
  assert.equal(h2.A10, 37);
  assert.equal(h2.B10, "Trabajador 37");
  assert.equal(h3.A10, 73);
  assert.equal(h3.B17, "Trabajador 80");
  assert.equal(h3.B18, undefined); // filas sin entrega: vacías
  assert.equal(h3.A45, 108);
  assert.equal(h1.D10, "10000000");
  assert.equal(h1.H10, "D");
  assert.equal(h1.H11, "H");
  assert.equal(h1.H12, "R");
  assert.equal(h1.I10, "05/12/2026");
  assert.equal(h1.J10, "—"); // sin renovación
  assert.equal(h1.J11, "05/06/2027");
  assert.equal(h1.M10, "Talla L");
  for (const h of [h1, h2, h3, h4]) {
    assert.equal(h.A47, "NOMBRE: Ana Ruiz");
    assert.equal(h.A48, "CARGO: Supervisora SSOMA");
    assert.equal(h.I47, "FECHA: 15/12/2026");
  }
  assert.equal(h4.A6, "Guantes");
  // Plantilla propia: conserva logo, código y texto legal.
  assert.equal(hojas[0].sinImagenes, false);
  assert.equal("M1" in h1, false);
  assert.equal("A49" in h1, false);
  assert.equal(h1.E4, Number(RUC_PLANTILLA_BASE));
});

test("otra empresa con la plantilla base: sin logo, sin código y con su razón social", () => {
  const textoLegal = `…como trabajador de ${RAZON_SOCIAL_EN_TEXTO_LEGAL}`;
  const [h] = armarHojas({ empresa: OTRA, grupos: [{ titulo: "Casco", entregas: [] }], responsable: { nombre: "Ana" }, fecha: "2026-12-15", propia: false, textoLegal });
  assert.equal(h.sinImagenes, true);
  assert.equal(h.celdas.M1, null);
  assert.equal(h.celdas.A4, "COREVEX S.A.C.");
  assert.equal(h.celdas.E4, 20100070970);
  assert.equal(h.celdas.G4, null); // sin domicilio: vacío, no el de PP
  assert.equal(h.celdas.A49, "…como trabajador de COREVEX S.A.C.");
  assert.equal(h.celdas.A48, "CARGO:");
  // Sin razón social: su nombre.
  const [h2] = armarHojas({ empresa: { ...OTRA, razonSocial: null }, grupos: [{ titulo: "X", entregas: [] }], responsable: { nombre: "A" }, fecha: "2026-12-15", propia: false, textoLegal });
  assert.equal(h2.celdas.A49, "…como trabajador de COREVEXSAC");
});

test("kardex generado con la plantilla real: abre, 3 hojas, celdas en su lugar", async () => {
  const p = await abrirPlantilla(BUFFER);
  const hojas = armarHojas({
    empresa: OTRA,
    grupos: [{ titulo: "Botas punta de acero", entregas: entregas(40) }, { titulo: "Lentes", entregas: entregas(1) }],
    responsable: { nombre: "José Ñique", cargo: null },
    fecha: "2026-12-15",
    propia: false,
    textoLegal: String(p.valor("A49")),
  });
  const r = await abrir(await generarLibro(p, hojas));
  const libro = await r.texto("xl/workbook.xml");
  assert.deepEqual([...libro.matchAll(/<sheet name="([^"]*)"/g)].map((m) => m[1]), ["Botas punta de acero", "Botas punta de acero (2)", "Lentes"]);
  const h2 = await r.texto("xl/worksheets/sheet2.xml");
  assert.equal(celda(h2, "A10", r.textos), 37);
  assert.equal(celda(h2, "B13", r.textos), "Trabajador 40");
  assert.equal(celda(h2, "B14", r.textos), "");
  assert.equal(celda(h2, "M1", r.textos), "");
  assert.equal(celda(h2, "A47", r.textos), "NOMBRE: José Ñique");
  assert.ok(celda(h2, "A49", r.textos).endsWith("trabajador de COREVEX S.A.C."));
  assert.equal(r.zip.file("xl/media/image1.png"), null);
  assert.equal(fechaFormato("2026-02-03"), "03/02/2026");
});
