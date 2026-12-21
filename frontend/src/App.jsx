import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ProtectedRoute, RutaPublicaSoloInvitado } from "./components/auth/ProtectedRoute";
import { Spinner } from "./components/shared/Carga";
import MonitorSesion from "./components/shared/MonitorSesion";
import { PANTALLA_CARGANDO } from "./components/shared/clasesCarga";
import LimiteDeError from "./components/shared/LimiteDeError";
import PantallaError from "./components/shared/PantallaError";
import { esErrorDeChunk } from "./utils/erroresCliente";

// Cada página se descarga al entrar a su ruta (code-splitting): así Chart.js
// (Dashboard) y qrcode (Login) no viajan con quien solo abre otra sección.
const Login = lazy(() => import("./pages/Login"));
const RestablecerPassword = lazy(() => import("./pages/RestablecerPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Rrhh = lazy(() => import("./pages/Rrhh"));
const Operaciones = lazy(() => import("./pages/Operaciones"));
const Finanzas = lazy(() => import("./pages/Finanzas"));
const Administracion = lazy(() => import("./pages/Administracion"));
const Epp = lazy(() => import("./pages/Epp"));

// El menú y la barra de arriba (AppShell) para mostrar el error de una
// página que falló antes de dibujarlos (por ejemplo, en el cuerpo de la
// propia página). Se carga aparte para no sumar AppShell al archivo
// principal (lo baja el login); si la página ya se había abierto, ya está
// descargado y aparece al instante.
const MarcoConError = lazy(() =>
  import("./components/layout/AppShell").then(({ AppShell, DefaultTopbarExtra }) => ({
    default: function MarcoConError({ titulo, conBuscador, error }) {
      return (
        <AppShell title={titulo} topbarExtra={conBuscador ? <DefaultTopbarExtra /> : null}>
          <PantallaError error={error} />
        </AppShell>
      );
    },
  }))
);

function FalloDePagina({ error, titulo, conBuscador }) {
  // Sin título (login, restablecer contraseña) o si falta un archivo de la
  // app (el de AppShell también podría faltar): a pantalla completa.
  if (!titulo || esErrorDeChunk(error)) return <PantallaError error={error} completa />;
  return (
    <Suspense fallback={<PantallaError error={error} completa />}>
      <MarcoConError titulo={titulo} conBuscador={conBuscador} error={error} />
    </Suspense>
  );
}

// Boundary de cada página: un fallo en una página no deja la pantalla en
// blanco ni se lleva el menú, y con cualquier navegación (otra ruta, otros
// filtros en la URL, el mismo enlace otra vez) se vuelve a intentar. Los fallos DENTRO del contenido los atrapa
// antes el boundary de AppShell, que deja también la barra de arriba.
function Pagina({ titulo, conBuscador = false, children }) {
  const { pathname, search, key } = useLocation();
  return (
    <LimiteDeError claveReinicio={`${pathname}${search}#${key}`} fallback={(error) => <FalloDePagina error={error} titulo={titulo} conBuscador={conBuscador} />}>
      {children}
    </LimiteDeError>
  );
}

export default function App() {
  return (
    // Mismo aspecto que la pantalla de "Cargando sesión…" de ProtectedRoute,
    // para que la transición entre ambas no parpadee.
    <Suspense
      fallback={
        <div className={PANTALLA_CARGANDO} role="status">
          <Spinner tamano={20} />
          Cargando…
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route
          path="/login"
          element={
            <RutaPublicaSoloInvitado>
              <Pagina><Login /></Pagina>
            </RutaPublicaSoloInvitado>
          }
        />
        <Route path="/restablecer-password" element={<Pagina><RestablecerPassword /></Pagina>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute modulo="dashboard">
              <Pagina titulo="Dashboard general" conBuscador><Dashboard /></Pagina>
            </ProtectedRoute>
          }
        />
        <Route
          path="/rrhh"
          element={
            <ProtectedRoute modulo="rrhh">
              <Pagina titulo="RRHH"><Rrhh /></Pagina>
            </ProtectedRoute>
          }
        />
        <Route
          path="/operaciones"
          element={
            <ProtectedRoute modulo="operaciones">
              <Pagina titulo="Operaciones"><Operaciones /></Pagina>
            </ProtectedRoute>
          }
        />
        <Route
          path="/finanzas"
          element={
            <ProtectedRoute modulo="finanzas">
              <Pagina titulo="Finanzas"><Finanzas /></Pagina>
            </ProtectedRoute>
          }
        />
        <Route
          path="/epp"
          element={
            <ProtectedRoute modulo="epp">
              <Pagina titulo="Entrega de EPP"><Epp /></Pagina>
            </ProtectedRoute>
          }
        />
        <Route
          path="/administracion"
          element={
            <ProtectedRoute modulo="administracion">
              <Pagina titulo="Administración"><Administracion /></Pagina>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <MonitorSesion />
    </Suspense>
  );
}
