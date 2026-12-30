import { crearMapa, type Eleccion } from "./mapa";
import { iniciarPartida } from "./partida";
import "./estilos.css";

const panel = document.querySelector<HTMLElement>("#panel")!;
panel.innerHTML = `
  <label for="barrio">Barrio o zona</label>
  <select id="barrio" disabled>
    <option value="">Elegí un barrio o una zona</option>
  </select>
  <p id="eleccion" aria-live="polite">Tocá un barrio, la laguna o el Parque Lineal en el mapa.</p>
  <div id="juego"></div>
`;

const selector = panel.querySelector<HTMLSelectElement>("#barrio")!;
const texto = panel.querySelector<HTMLElement>("#eleccion")!;
const contenedor = document.querySelector<HTMLElement>("#mapa")!;

// En la lista, las zonas llevan un prefijo para no confundirse con un barrio.
const DE_ZONA = "zona:";

function grupo(titulo: string, opciones: HTMLOptionElement[]) {
  const g = document.createElement("optgroup");
  g.label = titulo;
  g.append(...opciones);
  return g;
}

let partida: ReturnType<typeof iniciarPartida> | undefined;

function mostrar({ barrio, plaza, zona }: Eleccion) {
  selector.value = barrio ?? (zona ? DE_ZONA + zona : "");
  const lineas: string[] = [];
  if (zona) lineas.push(`Zona: ${zona}`);
  if (barrio) lineas.push(`Barrio: ${barrio}`);
  if (lineas.length === 0) lineas.push("Sin barrio en ese punto.");
  if (plaza) lineas.unshift(plaza);
  texto.textContent = lineas.join(" · ");
  partida?.elegirBarrio(barrio);
}

try {
  const mapa = await crearMapa(contenedor, mostrar);
  selector.append(
    grupo("Barrios", mapa.barrios.map((nombre) => new Option(nombre, nombre))),
    grupo("Zonas", mapa.zonas.map((nombre) => new Option(nombre, DE_ZONA + nombre))),
  );
  selector.disabled = false;
  selector.addEventListener("change", () => {
    const valor = selector.value;
    if (valor.startsWith(DE_ZONA)) mapa.elegirZona(valor.slice(DE_ZONA.length));
    else mapa.elegirBarrio(valor);
  });
  partida = iniciarPartida(panel.querySelector<HTMLElement>("#juego")!, mapa);
} catch (error) {
  console.error(error);
  contenedor.innerHTML = "<p>No se pudo cargar el mapa. Probá recargar la página.</p>";
  texto.textContent = "";
}
