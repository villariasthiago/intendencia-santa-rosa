/** Acerca del juego: qué es real y qué es inventado. */
import { crear } from "./dom";

export const AVISO_DE_FICCION = "Juego de ficción. No representa a ningún gobierno ni partido.";

const REAL = [
  "La ciudad, sus barrios y sus calles. Mapa © colaboradores de OpenStreetMap y Overture Maps.",
  "Los problemas, publicados en 2025 y 2026. El juego no afirma que en 2028 sigan igual.",
  "Los montos de base del Presupuesto 2027 de Santa Rosa.",
  "Las reglas del Concejo: Ley 1597 y reglamento interno. Donde el juego las interpreta, se anota aparte.",
  "Los nombres de los partidos.",
];
const FICTICIO = [
  "Los costos de reclamos y obras (salvo los que salen del presupuesto), los plazos y los efectos.",
  "Los votos, los resultados de las elecciones y los medios.",
  "Los nombres de concejales y candidatos son inventados. Doce aluden a concejales actuales con el nombre deformado; " +
    "su conducta, sus intereses y sus lealtades en el juego son inventados.",
];

export function acercaDelJuego() {
  const seccion = crear("section", "", "acerca");
  seccion.append(crear("h2", "Acerca del juego"), crear("p", AVISO_DE_FICCION, "estado"));
  for (const [titulo, puntos] of [["Qué es real", REAL], ["Qué es ficticio", FICTICIO]] as const) {
    const lista = crear("ul");
    lista.append(...puntos.map((p) => crear("li", p)));
    seccion.append(crear("h3", titulo), lista);
  }
  return seccion;
}
