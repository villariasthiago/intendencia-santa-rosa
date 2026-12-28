import { config } from "../core/config";
import { crearMapa, type Eleccion } from "./mapa";
import "./estilos.css";

const panel = document.querySelector<HTMLElement>("#panel")!;
panel.innerHTML = `
  <label for="barrio">Barrio</label>
  <select id="barrio" disabled>
    <option value="">Elegí un barrio</option>
  </select>
  <p id="eleccion" aria-live="polite">Tocá un barrio en el mapa.</p>
  <p>Vas a gobernar la ciudad durante ${config.mesesDeMandato} meses.</p>
  <button type="button" disabled>Empezar (pronto)</button>
`;

const selector = panel.querySelector<HTMLSelectElement>("#barrio")!;
const texto = panel.querySelector<HTMLElement>("#eleccion")!;
const contenedor = document.querySelector<HTMLElement>("#mapa")!;

function mostrar({ barrio, plaza }: Eleccion) {
  selector.value = barrio ?? "";
  const lineas = [barrio ? `Barrio: ${barrio}` : "Sin barrio en ese punto."];
  if (plaza) lineas.unshift(plaza);
  texto.textContent = lineas.join(" · ");
}

try {
  const mapa = await crearMapa(contenedor, mostrar);
  selector.append(...mapa.barrios.map((nombre) => new Option(nombre, nombre)));
  selector.disabled = false;
  selector.addEventListener("change", () => mapa.elegirBarrio(selector.value));
} catch (error) {
  console.error(error);
  contenedor.innerHTML = "<p>No se pudo cargar el mapa. Probá recargar la página.</p>";
  texto.textContent = "";
}
