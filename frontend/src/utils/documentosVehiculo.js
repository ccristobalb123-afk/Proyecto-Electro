// ---- Catálogo de documentos (espejo de backend/src/lib/documentosVehiculo.js) ----
// `vence: false`: Tarjeta de Propiedad y Lunas Polarizadas pueden no
// tener vencimiento (sin fecha = "No vence", sin alerta).
// `soloGrua`: el Brazo Hidráulico y la Canastilla son solo de grúas; en
// ellas vienen marcados (al registrarla y al cambiar un vehículo a Grúa) y
// se pueden desmarcar.
export const CATALOGO_DOCUMENTOS = [
  { clave: "SOAT", nombre: "SOAT", vence: true },
  { clave: "REVISION_TECNICA", nombre: "Revisión Técnica", vence: true },
  { clave: "SEGURO_TODO_RIESGO", nombre: "Seguro Contra Todo Riesgo", vence: true },
  { clave: "TARJETA_PROPIEDAD", nombre: "Tarjeta de Propiedad", vence: false },
  { clave: "HABILITACION_VEHICULAR", nombre: "Habilitación Vehicular / Tarjeta de Circulación", vence: true },
  { clave: "LUNAS_POLARIZADAS", nombre: "Lunas Polarizadas", vence: false },
  { clave: "BRAZO_HIDRAULICO", nombre: "Brazo Hidráulico", vence: true, soloGrua: true },
  { clave: "CANASTILLA", nombre: "Canastilla", vence: true, soloGrua: true },
];
export const DIAS_ANTICIPACION_POR_DEFECTO = 30;

export function documentosDisponibles(tipoUnidad) {
  return CATALOGO_DOCUMENTOS.filter((d) => !d.soloGrua || tipoUnidad === "Grúa");
}

// Estado del formulario: una entrada por tipo del catálogo. SOAT y
// Tarjeta de Propiedad vienen marcados (todo vehículo los tiene); el
// resto se marca según aplique.
const MARCADOS_POR_DEFECTO = ["SOAT", "TARJETA_PROPIEDAD"];
export function documentosFormVacios() {
  return Object.fromEntries(
    CATALOGO_DOCUMENTOS.map((d) => [
      d.clave,
      { marcado: MARCADOS_POR_DEFECTO.includes(d.clave), fechaEmision: "", fechaVencimiento: "", diasAnticipacion: DIAS_ANTICIPACION_POR_DEFECTO, archivo: null },
    ])
  );
}

/**
 * Documentos del formulario al elegir otro tipo de unidad: los exclusivos
 * de grúas que no estén guardados se marcan al pasar a Grúa y se
 * desmarcan al salir. `tipoOriginal`: el del vehículo ya guardado; al
 * volver a él no se marca nada (una grúa existente no cambia sola).
 */
export function documentosAlCambiarTipo(documentos, tipoNuevo, tipoOriginal = null) {
  const marcado = tipoNuevo === "Grúa" && tipoNuevo !== tipoOriginal;
  const cambios = CATALOGO_DOCUMENTOS.filter((d) => d.soloGrua && !documentos[d.clave].id).map((d) => [d.clave, { ...documentos[d.clave], marcado }]);
  return { ...documentos, ...Object.fromEntries(cambios) };
}

/**
 * Efecto de guardar el cambio de tipo, para el aviso previo. Listas de
 * nombres: qué se mantiene, qué deja de corresponder (se conserva
 * aparte), qué vuelve a contar, qué se agrega, qué queda pendiente (sin
 * vencimiento cargado) y qué se elimina por haberse desmarcado.
 */
export function resumenCambioTipo(documentos, tipoNuevo) {
  const r = { mantienen: [], otroTipo: [], vuelven: [], agregan: [], pendientes: [], eliminan: [] };
  const disponibles = new Set(documentosDisponibles(tipoNuevo).map((d) => d.clave));
  for (const info of CATALOGO_DOCUMENTOS) {
    const d = documentos[info.clave];
    if (!disponibles.has(info.clave)) {
      if (d.id) r.otroTipo.push(info.nombre);
    } else if (d.id && d.otroTipo) r.vuelven.push(info.nombre);
    else if (d.id) r[d.marcado ? "mantienen" : "eliminan"].push(info.nombre);
    else if (d.marcado) r[info.vence && !d.fechaVencimiento ? "pendientes" : "agregan"].push(info.nombre);
  }
  return r;
}

// Desde un vehículo ya guardado (para editar). Los de otro tipo van con
// `otroTipo`: no se ven ni se envían, salvo que se elija el tipo al que
// corresponden (entonces vuelven a contar).
export function documentosFormDesde(vehiculo) {
  const base = Object.fromEntries(Object.entries(documentosFormVacios()).map(([k, v]) => [k, { ...v, marcado: false }]));
  const guardados = [...vehiculo.documentos, ...(vehiculo.documentosOtroTipo ?? []).map((d) => ({ ...d, otroTipo: true }))];
  for (const d of guardados) {
    base[d.tipo] = {
      marcado: true,
      otroTipo: !!d.otroTipo,
      id: d.id,
      fechaEmision: d.fechaEmision || "",
      fechaVencimiento: d.fechaVencimiento || "",
      diasAnticipacion: d.diasAnticipacion,
      archivo: null,
      archivoUrl: d.archivoUrl,
      archivoNombre: d.archivoNombre,
    };
  }
  return base;
}

// Mismas reglas que el backend; devuelve { clave: mensaje } (vacío = ok).
export function validarDocumentos(documentos, tipoUnidad) {
  const errores = {};
  for (const info of documentosDisponibles(tipoUnidad)) {
    const d = documentos[info.clave];
    if (!d?.marcado) continue;
    if (d.fechaEmision && d.fechaVencimiento && d.fechaVencimiento < d.fechaEmision) {
      errores[info.clave] = "El vencimiento no puede ser anterior a la fecha de inspección o emisión.";
    } else if (!Number.isInteger(Number(d.diasAnticipacion)) || Number(d.diasAnticipacion) < 1 || Number(d.diasAnticipacion) > 365) {
      errores[info.clave] = "Los días de anticipación deben ser un número entero entre 1 y 365.";
    }
  }
  return errores;
}

// Los marcados que corresponden al tipo de unidad (los únicos que se
// suben y se envían).
export function documentosMarcados(documentos, tipoUnidad) {
  return documentosDisponibles(tipoUnidad).filter((info) => documentos[info.clave]?.marcado);
}

// Lo que se manda al backend: solo los marcados. `subidos` trae
// { clave: { url, nombre } } de los archivos que se acaban de subir.
export function documentosParaEnviar(documentos, tipoUnidad, subidos = {}) {
  return documentosMarcados(documentos, tipoUnidad).map((info) => {
    const d = documentos[info.clave];
    return {
      tipo: info.clave,
      fechaEmision: d.fechaEmision || null,
      fechaVencimiento: d.fechaVencimiento || null,
      diasAnticipacion: Number(d.diasAnticipacion),
      ...(subidos[info.clave] ? { archivoUrl: subidos[info.clave].url, archivoNombre: subidos[info.clave].nombre } : {}),
    };
  });
}
