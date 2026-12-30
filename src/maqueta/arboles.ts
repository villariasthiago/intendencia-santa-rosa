/** Árboles ficticios dentro de los espacios verdes reales. */
import { azar } from "../core/azar.ts";
import { puntoEnPoligonos, type Poligono, type Punto } from "../core/geo.ts";
import { superficie } from "./edificios.ts";

export interface Pieza {
  type: "Feature";
  /** p: parte del árbol. t: tono. b y h: base y altura en metros. */
  properties: { p: "tronco" | "copa"; t: number; b: number; h: number };
  geometry: { type: "Polygon"; coordinates: Punto[][] };
}

const GRADO = 111_320;

function rueda([x, y]: Punto, radio: number, lados: number): Punto[] {
  const enX = radio / (GRADO * Math.cos((y * Math.PI) / 180));
  const enY = radio / GRADO;
  const puntos = Array.from({ length: lados }, (_, i): Punto => {
    const a = (i / lados) * 2 * Math.PI;
    return [x + enX * Math.cos(a), y + enY * Math.sin(a)];
  });
  return [...puntos, puntos[0]];
}

/** `cada`: metros cuadrados por árbol. Con la misma semilla salen siempre los mismos. */
export function plantar(verdes: Poligono[], agua: Poligono[], cada: number, tope: number, semilla = 1892) {
  const piezas: Pieza[] = [];
  let cantidad = 0;
  const sortear = () => {
    const [valor, siguiente] = azar(semilla);
    semilla = siguiente;
    return valor;
  };
  for (const verde of verdes) {
    const xs = verde[0].map((p) => p[0]);
    const ys = verde[0].map((p) => p[1]);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [ancho, alto] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
    const quiero = Math.ceil(superficie(verde[0]) / cada);
    for (let i = 0, puestos = 0; i < quiero * 4 && puestos < quiero; i++) {
      if (cantidad >= tope) return { piezas, cantidad };
      const centro: Punto = [x0 + ancho * sortear(), y0 + alto * sortear()];
      if (!puntoEnPoligonos(centro, [verde]) || puntoEnPoligonos(centro, agua)) continue;
      const talla = 0.8 + sortear() * 0.7;
      const t = Math.floor(sortear() * 3);
      const pieza = (p: "tronco" | "copa", radio: number, b: number, h: number, lados: number) =>
        piezas.push({
          type: "Feature",
          properties: { p, t, b: b * talla, h: h * talla },
          geometry: { type: "Polygon", coordinates: [rueda(centro, radio * talla, lados)] },
        });
      pieza("tronco", 0.35, 0, 2, 4);
      pieza("copa", 2.2, 1.8, 3.8, 8);
      pieza("copa", 1.5, 3.8, 5.6, 8);
      puestos++;
      cantidad++;
    }
  }
  return { piezas, cantidad };
}
