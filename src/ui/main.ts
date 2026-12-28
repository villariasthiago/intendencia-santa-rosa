import { config } from "../core/config";
import "./estilos.css";

const panel = document.querySelector<HTMLElement>("#panel")!;
panel.innerHTML = `
  <h2>En construcción</h2>
  <p>Vas a gobernar la ciudad durante ${config.mesesDeMandato} meses.</p>
  <button type="button" disabled>Empezar (pronto)</button>
`;
