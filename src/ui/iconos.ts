/** Íconos de línea propios, en una grilla de 24 × 24. */
const DIBUJOS: Record<string, string> = {
  // Menú
  mapa: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6ZM9 4v14M15 6v14",
  gestion: "M9 3h6v5H9V3ZM3 16h6v5H3v-5ZM15 16h6v5h-6v-5ZM12 8v4M6 16v-4h12v4",
  reclamos: "M4 5h16v11H9l-5 4V5ZM8 9h8M8 12h5",
  obras: "M3 20h18M6 20V8l7-4v16M13 10h5v10M9 10v1M9 14v1",
  concejo: "M4 20h16M5 9h14L12 4 5 9ZM7 9v8M12 9v8M17 9v8",
  presupuesto: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  municipio: "M9 3h6v5H9V3ZM3 16h6v5H3v-5ZM15 16h6v5h-6v-5ZM12 8v4M6 16v-4h12v4",
  diario: "M4 4h13v16H6a2 2 0 0 1-2-2V4ZM17 9h3v9a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4",
  opciones: "M5 12h.01M12 12h.01M19 12h.01",
  // Temas
  calle: "M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3",
  via: "M8 3v18M16 3v18M5 6h14M5 12h14M5 18h14",
  agua: "M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z",
  cloaca: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM7 9h10M6 12h12M7 15h10",
  lluvia: "M7 14a4 4 0 1 1 .8-7.9A5 5 0 0 1 17.5 7 3.5 3.5 0 0 1 17 14H7M8 17l-1 3M12 17l-1 3M16 17l-1 3",
  arbol: "M12 21v-5M12 3l5 7h-3l4 6H6l4-6H7l5-7Z",
  basura: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  colectivo: "M5 4h14v13H5V4ZM5 11h14M8 20v-3M16 20v-3M8 14h.01M16 14h.01",
  luz: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11Z",
  semaforo: "M8 3h8v18H8V3ZM12 7h.01M12 12h.01M12 17h.01",
  llave: "M14.5 4a5 5 0 0 0-4.3 7.4L4 17.6 6.4 20l6.2-6.2A5 5 0 0 0 20 9.5L17 12l-4-4 3-3.5Z",
  escudo: "M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6l7-3Z",
  sonido: "M4 9h4l5-4v14l-5-4H4V9ZM17 9a4 4 0 0 1 0 6",
  fuego: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 2 2 2 2 2s0-4 1-7Z",
  plata: "M12 3v18M16 7h-6a2.500 2.500 0 0 0 0 5h4a2.500 2.500 0 0 1 0 5H7",
  // Obras, por id
  cordon: "M3 16h18v4H3v-4ZM3 12h18M9 16v4M15 16v4",
  sum: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5",
  playon: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM3 12h18M12 3v18",
  garita: "M4 6h16M6 6v14M18 6v14M9 20v-5h6v5",
  desague: "M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0",
  pavimento: "M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3",
  cloacal: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM7 9h10M6 12h12M7 15h10",
  canales: "M4 6h16l-3 12H7L4 6ZM6 11c2-2 4 2 6 0s4 2 6 0",
  relleno: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  corredor: "M12 21v-5M12 3l5 7h-3l4 6H6l4-6H7l5-7Z",
  laguna: "M4 14c2-6 14-6 16 0-2 6-14 6-16 0ZM9 13c1-1 2 1 3 0s2 1 3 0",
  escoba: "M14 3l-4 9M7 12h8l2 8H5l2-8ZM10 16v4M13 16v4",
};

const SVG = "http://www.w3.org/2000/svg";

export function icono(nombre: string, tamano = 24): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  for (const [clave, valor] of Object.entries({
    viewBox: "0 0 24 24",
    width: tamano,
    height: tamano,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 2,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    focusable: "false",
  })) {
    svg.setAttribute(clave, String(valor));
  }
  const trazo = document.createElementNS(SVG, "path");
  trazo.setAttribute("d", DIBUJOS[nombre] ?? DIBUJOS.reclamos);
  svg.append(trazo);
  return svg;
}
