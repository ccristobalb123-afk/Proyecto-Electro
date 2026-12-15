import { useState } from "react";
import * as empresasService from "../../services/empresasService";
import { useAsyncList } from "../../hooks/useAsyncList";
import { useAccion } from "../../hooks/useAccion";
import { useToast } from "../../context/ToastContext";
import { useConfirm } from "../../context/ConfirmContext";
import { useAuth } from "../../context/AuthContext";
import { Modal, ModalActions } from "../shared/Modal";
import { BotonCarga } from "../shared/Carga";
import Esqueleto from "../shared/Esqueleto";
import EstadoError from "../shared/EstadoError";
import EstadoVacio from "../shared/EstadoVacio";
import EtiquetaEmpresa from "../shared/EtiquetaEmpresa";
import { CAMPO, FILA, AYUDA_TEXTO, ERROR_CAMPO, OBLIGATORIO, NOTA_OBLIGATORIOS } from "../shared/clasesModal";
import { CABECERA_TARJETA, ETIQUETA_TARJETA, GRILLA_TARJETAS, PIE_TARJETA, TARJETA } from "../shared/clasesTarjeta";
import { rucValido } from "../finanzas/finanzasUtils";

// ---------- Tarjetas ----------
const INFO = "min-w-0 flex-1";
const NOMBRE = "text-[14px] font-bold text-text wrap-anywhere";
const SLUG = "mt-0.5 text-[12px] text-muted [font-family:var(--font-mono)] wrap-anywhere";
const CUERPO = "mt-0.5 flex flex-1 flex-col gap-2.5 border-t border-t-border px-4 pt-3 pb-3.5";
const DATO = "min-w-0";
const VALOR = "mt-0.5 text-[13px] text-text wrap-anywhere";
const SIN_DATO = "mt-0.5 text-[13px] text-muted";
const USUARIOS = "ml-auto text-xs font-semibold text-muted";

// ---------- Formulario ----------
const MAX = { nombre: 60, slug: 30, razonSocial: 150, domicilio: 200, actividadEconomica: 150 };

function formVacio() {
  return { nombre: "", slug: "", razonSocial: "", ruc: "", domicilio: "", actividadEconomica: "" };
}

function formDe(e) {
  return {
    nombre: e.nombre,
    slug: e.slug,
    razonSocial: e.razonSocial || "",
    ruc: e.ruc || "",
    domicilio: e.domicilio || "",
    actividadEconomica: e.actividadEconomica || "",
  };
}

/** "Procesos Productivos SAC" → "procesos-productivos" (sin tildes ni forma societaria). */
function sugerirSlug(nombre) {
  return String(nombre || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/(?:[\s,]+|(?<=[a-z]))S\.?A\.?C\.?$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX.slug)
    .replace(/-+$/, "");
}

const SLUG_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function Dato({ etiqueta, valor }) {
  return (
    <div className={DATO}>
      <span className={ETIQUETA_TARJETA}>{etiqueta}</span>
      {valor ? <p className={VALOR}>{valor}</p> : <p className={SIN_DATO}>Sin registrar</p>}
    </div>
  );
}

/**
 * Formulario de alta o edición. Se monta de nuevo en cada apertura (key),
 * así toma los datos de la empresa elegida sin efectos.
 */
function FormEmpresa({ empresa, guardando, onGuardar, onCancelar }) {
  const [f, setF] = useState(() => (empresa ? formDe(empresa) : formVacio()));
  // En el alta, el identificador se sugiere a partir del nombre hasta que
  // alguien lo escribe a mano. Al editar, nunca cambia solo.
  const [slugManual, setSlugManual] = useState(!!empresa);
  const [error, setError] = useState("");

  function cambiarNombre(nombre) {
    setF((prev) => ({ ...prev, nombre, slug: slugManual ? prev.slug : sugerirSlug(nombre) }));
  }

  async function enviar(e) {
    e.preventDefault();
    setError("");
    const datos = {
      nombre: f.nombre.trim(),
      slug: f.slug.trim().toLowerCase(),
      razonSocial: f.razonSocial.trim() || null,
      ruc: f.ruc.trim() || null,
      domicilio: f.domicilio.trim() || null,
      actividadEconomica: f.actividadEconomica.trim() || null,
    };
    if (datos.nombre.length < 2) return setError("Ingresa el nombre de la empresa.");
    if (datos.slug.length < 2 || !SLUG_VALIDO.test(datos.slug)) {
      return setError("El identificador debe tener al menos 2 caracteres: minúsculas, números y guiones (ej. procesos-productivos).");
    }
    if (datos.ruc && !rucValido(datos.ruc)) return setError("El RUC no es válido: revisa los 11 dígitos.");
    try {
      await onGuardar(datos);
    } catch (err) {
      setError(err.message || "No se pudo guardar la empresa.");
    }
  }

  return (
    <form onSubmit={enviar} noValidate>
      <p className={NOTA_OBLIGATORIOS}>
        Los campos con <span className={OBLIGATORIO}>*</span> son obligatorios.
      </p>
      <div className={CAMPO}>
        <label>
          Nombre <span className={OBLIGATORIO}>*</span>
          <input required maxLength={MAX.nombre} value={f.nombre} onChange={(e) => cambiarNombre(e.target.value)} placeholder="Ej. Procesos Productivos SAC" />
        </label>
      </div>
      <div className={CAMPO}>
        <label>
          Identificador (slug) <span className={OBLIGATORIO}>*</span>
          <input
            required
            maxLength={MAX.slug}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={f.slug}
            onChange={(e) => {
              setSlugManual(true);
              setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") });
            }}
            placeholder="Ej. procesos-productivos"
            aria-describedby="ayuda-slug-empresa"
          />
        </label>
        <p className={`${AYUDA_TEXTO} mt-1.5 mb-0`} id="ayuda-slug-empresa">
          Va en los enlaces y filtros (?empresa=…): minúsculas, números y guiones.
        </p>
      </div>
      <div className={CAMPO}>
        <label>
          Razón social
          <input maxLength={MAX.razonSocial} value={f.razonSocial} onChange={(e) => setF({ ...f, razonSocial: e.target.value })} placeholder="Ej. PROCESOS PRODUCTIVOS S.A.C." />
        </label>
      </div>
      <div className={FILA}>
        <div className={CAMPO}>
          <label>
            RUC
            <input
              inputMode="numeric"
              maxLength={11}
              value={f.ruc}
              onChange={(e) => setF({ ...f, ruc: e.target.value.replace(/\D/g, "").slice(0, 11) })}
              placeholder="11 dígitos"
            />
          </label>
        </div>
        <div className={CAMPO}>
          <label>
            Actividad económica
            <input maxLength={MAX.actividadEconomica} value={f.actividadEconomica} onChange={(e) => setF({ ...f, actividadEconomica: e.target.value })} placeholder="Ej. 9609 - Otras actividades…" />
          </label>
        </div>
      </div>
      <div className={CAMPO}>
        <label>
          Domicilio
          <input maxLength={MAX.domicilio} value={f.domicilio} onChange={(e) => setF({ ...f, domicilio: e.target.value })} placeholder="Ej. Calle Federico Villarreal 555, San Isidro" />
        </label>
      </div>
      {error && (
        <p className={ERROR_CAMPO} role="alert">
          {error}
        </p>
      )}
      <ModalActions onCancel={onCancelar}>
        <BotonCarga type="submit" cargando={guardando} textoCargando={empresa ? "Guardando…" : "Creando empresa…"}>
          {empresa ? "Guardar cambios" : "Crear empresa"}
        </BotonCarga>
      </ModalActions>
    </form>
  );
}

/**
 * Administración › Empresas (solo SuperAdmin; el backend también lo exige).
 * Alta y edición de nombre, identificador y datos fiscales. Quien crea una
 * empresa recibe acceso a ella; a los demás usuarios se les da en Usuarios.
 * `modal` y `apertura` vienen de Administración: el botón «Nueva empresa»
 * está en la barra superior.
 */
export default function EmpresasPanel({ modal, apertura, onAbrir }) {
  const { mostrarToast } = useToast();
  const { confirmar } = useConfirm();
  const { recargarEmpresas } = useAuth();
  const acciones = useAccion();
  const guardando = acciones.ocupado("empresa");
  const { data: empresas, setData: setEmpresas, loading, error, reload } = useAsyncList((signal) => empresasService.listarEmpresasAdmin({ signal }), []);

  const editando = modal.dato;

  async function guardar(datos) {
    // Cambiar el identificador no toca ningún registro, pero los enlaces
    // guardados con el anterior dejan de filtrar: se avisa antes.
    if (editando && datos.slug !== editando.slug) {
      const ok = await confirmar({
        titulo: `¿Cambiar el identificador de ${editando.nombre}?`,
        mensaje: `Pasará de «${editando.slug}» a «${datos.slug}». Sus registros no cambian, pero los enlaces guardados con ?empresa=${editando.slug} (favoritos, avisos ya enviados) dejarán de filtrar por esta empresa.`,
        textoConfirmar: "Cambiar identificador",
      });
      if (!ok) return;
    }
    await acciones.ejecutar("empresa", async () => {
      const guardada = editando ? await empresasService.actualizarEmpresa(editando.id, datos) : await empresasService.crearEmpresa(datos);
      setEmpresas((prev) => (editando ? prev.map((e) => (e.id === guardada.id ? guardada : e)) : [...prev, guardada]));
      // Selectores, filtros y etiquetas de toda la app.
      await recargarEmpresas();
      modal.cerrar();
      mostrarToast(editando ? "Empresa actualizada" : `Empresa ${guardada.nombre} creada. Ya tienes acceso a ella.`, { tipo: "success" });
    });
  }

  return (
    <section aria-labelledby="titulo-empresas">
      <h2 id="titulo-empresas" className="sr-only">
        Empresas
      </h2>
      {loading ? (
        <Esqueleto forma="tarjetas" cantidad={2} grilla={GRILLA_TARJETAS} texto="Cargando empresas…" />
      ) : error ? (
        <EstadoError error={error} onReintentar={reload} />
      ) : empresas.length === 0 ? (
        <EstadoVacio titulo="No hay empresas registradas" accionLabel="Nueva empresa" onAccion={() => onAbrir(null)} />
      ) : (
        <div className={GRILLA_TARJETAS}>
          {empresas.map((e) => (
            <article className={TARJETA} key={e.id} aria-label={e.nombre}>
              <div className={CABECERA_TARJETA}>
                <div className={INFO}>
                  <div className={NOMBRE}>{e.nombre}</div>
                  <div className={SLUG}>{e.slug}</div>
                </div>
                <EtiquetaEmpresa empresa={e.slug} corto />
              </div>
              <div className={CUERPO}>
                <Dato etiqueta="Razón social" valor={e.razonSocial} />
                <Dato etiqueta="RUC" valor={e.ruc} />
                <Dato etiqueta="Domicilio" valor={e.domicilio} />
                <Dato etiqueta="Actividad económica" valor={e.actividadEconomica} />
              </div>
              <div className={PIE_TARJETA}>
                <button className="btn-outline-sm" type="button" onClick={() => onAbrir(e)} aria-label={`Editar ${e.nombre}`}>
                  Editar
                </button>
                <span className={USUARIOS}>{e.usuarios === 1 ? "1 usuario con acceso" : `${e.usuarios} usuarios con acceso`}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modal.abierto}
        ocupado={guardando}
        title={editando ? "Editar empresa" : "Nueva empresa"}
        subtitle={editando ? editando.nombre : "Los datos fiscales salen en la cabecera de los formatos que se imprimen."}
        onClose={modal.cerrar}
      >
        <FormEmpresa key={apertura} empresa={editando} guardando={guardando} onGuardar={guardar} onCancelar={modal.cerrar} />
      </Modal>
    </section>
  );
}
