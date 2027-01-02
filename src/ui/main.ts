import { crearMapa, type Eleccion } from "./mapa";
import { iniciarPartida } from "./partida";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./estilos.css";

const INVITACION = "Tocá un barrio, la laguna o el Parque Lineal en el mapa.";
const lugar = document.createElement("div");
lugar.className = "lugar";
lugar.innerHTML = `
  <label for="barrio">Barrio o zona</label>
  <select id="barrio" data-foco="barrio" disabled>
    <option value="">Elegí un barrio o una zona</option>
  </select>
  <p id="eleccion">${INVITACION}</p>
`;

const selector = lugar.querySelector<HTMLSelectElement>("#barrio")!;
const texto = lugar.querySelector<HTMLElement>("#eleccion")!;
const contenedor = document.querySelector<HTMLElement>("#mapa")!;

// En la lista, las zonas llevan un prefijo para no confundirse con un barrio.
const DE_ZONA = "zona:";

function grupo(titulo: string, opciones: HTMLOptionElement[]) {
  const g = document.createElement("optgroup");
  g.label = titulo;
  g.append(...opciones);
  return g;
}

// Lo que se toca se avisa también sobre el mapa, unos segundos.
const aviso = document.createElement("p");
aviso.className = "tocado";
aviso.setAttribute("aria-live", "polite");
let apagar: ReturnType<typeof setTimeout>;

let partida: ReturnType<typeof iniciarPartida> | undefined;

function mostrar({ barrio, plaza, zona, tocado }: Eleccion) {
  selector.value = barrio ?? (zona ? DE_ZONA + zona : "");
  const lineas: string[] = [];
  if (zona) lineas.push(`Zona: ${zona}`);
  if (barrio) lineas.push(`Barrio: ${barrio}`);
  // Sin toque y sin lugar, se soltó la elección: no hay nada que avisar.
  const soltado = !tocado && !barrio && !zona;
  if (lineas.length === 0) lineas.push(soltado ? INVITACION : "Sin barrio en ese punto.");
  if (plaza) lineas.unshift(plaza);
  texto.textContent = lineas.join(" · ");
  aviso.textContent = soltado ? "" : texto.textContent;
  clearTimeout(apagar);
  apagar = setTimeout(() => (aviso.textContent = ""), 6000);
  partida?.elegirBarrio(barrio, tocado);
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
  contenedor.append(aviso);
  partida = iniciarPartida(mapa, lugar);
} catch (error) {
  console.error(error);
  contenedor.innerHTML = "<p>No se pudo cargar el mapa. Probá recargar la página.</p>";
  texto.textContent = "";
}
