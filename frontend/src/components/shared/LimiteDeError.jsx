import { Component } from "react";

/**
 * Error boundary: si algo dentro falla al dibujarse, muestra
 * `fallback(error)` en vez de dejar la pantalla en blanco. Con
 * `claveReinicio` distinta (por ejemplo la ruta) vuelve a intentar
 * dibujar el contenido: así, al cambiar de página, se recupera solo.
 *
 * No reporta nada: el aviso al servidor sale de createRoot (main.jsx,
 * onCaughtError), un solo sitio para todos los boundaries.
 */
export default class LimiteDeError extends Component {
  state = { error: null, clave: this.props.claveReinicio };

  static getDerivedStateFromError(error) {
    return { error };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.claveReinicio !== state.clave) return { error: null, clave: props.claveReinicio };
    return null;
  }

  render() {
    if (this.state.error) return this.props.fallback(this.state.error);
    return this.props.children;
  }
}
