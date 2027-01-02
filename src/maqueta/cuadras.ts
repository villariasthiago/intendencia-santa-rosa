/** Corta las calles de tierra en cuadras, en los cruces. Lo usa el script que arma `cuadras.json`. */
import { puntoEnPoligonos, redondear, type Poligono, type Punto } from "../core/geo.ts";
import type { Calle } from "./entorno.ts";

export const CORTE = {
  /** Un pedazo más corto se une con el de al lado. */
  minima: 40,
  /** Uno más largo, sin cruces, se parte en pedazos de unos `ideal` metros. */
  maxima: 150,
  ideal: 100,
  /** Cuánto puede faltar para que dos líneas cuenten como cruzadas. */
  margen: 3,
};

const LARGO_DE_UN_GRADO = 111_320;
/** De grados a metros, suficiente para una ciudad. */
const METROS_X = LARGO_DE_UN_GRADO * Math.cos((-36.62 * Math.PI) / 180);
const aMetros = ([x, y]: Punto): Punto => [x * METROS_X, y * LARGO_DE_UN_GRADO];
const aGrados = ([x, y]: Punto): Punto => redondear([x / METROS_X, y / LARGO_DE_UN_GRADO]);

export interface Cuadra {
  /** Sale del punto medio: no cambia si se vuelve a armar con las mismas calles. */
  id: string;
  barrio: string;
  linea: Punto[];
}

type Segmento = [calle: number, a: Punto, b: Punto];
const CELDA = 150;

function celdasDe(a: Punto, b: Punto): string[] {
  const { margen } = CORTE;
  const rango = (i: 0 | 1) => [
    Math.floor((Math.min(a[i], b[i]) - margen) / CELDA),
    Math.floor((Math.max(a[i], b[i]) + margen) / CELDA),
  ];
  const [[x0, x1], [y0, y1]] = [rango(0), rango(1)];
  const celdas: string[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) celdas.push(`${x},${y}`);
  return celdas;
}

const largo = (a: Punto, b: Punto) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A qué distancia del comienzo de la línea la cruza otra calle. */
function cruces(linea: Punto[], propia: number, grilla: Map<string, Segmento[]>): number[] {
  const distancias: number[] = [];
  let hasta = 0;
  for (let i = 1; i < linea.length; i++) {
    const [a, b] = [linea[i - 1], linea[i]];
    const n = largo(a, b);
    if (n === 0) continue;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const vistos = new Set<Segmento>();
    for (const celda of celdasDe(a, b)) {
      for (const segmento of grilla.get(celda) ?? []) {
        const [calle, p, q] = segmento;
        if (calle === propia || vistos.has(segmento)) continue;
        vistos.add(segmento);
        const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
        const m = Math.hypot(ex, ey);
        const d = dx * ey - dy * ex;
        // Casi paralelas: es la continuación de la calle, no una esquina.
        if (m === 0 || Math.abs(d) / (n * m) < 0.5) continue;
        const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / d;
        const u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / d;
        const { margen } = CORTE;
        if (t < -margen / n || t > 1 + margen / n || u < -margen / m || u > 1 + margen / m) continue;
        distancias.push(hasta + Math.max(0, Math.min(1, t)) * n);
      }
    }
    hasta += n;
  }
  return distancias;
}

/** Punto a `distancia` metros del comienzo. */
function puntoA(linea: Punto[], distancia: number): Punto {
  let resto = distancia;
  for (let i = 1; i < linea.length; i++) {
    const n = largo(linea[i - 1], linea[i]);
    if (resto <= n && n > 0) {
      const [a, b, t] = [linea[i - 1], linea[i], resto / n];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    resto -= n;
  }
  return linea[linea.length - 1];
}

function tramo(linea: Punto[], desde: number, hasta: number): Punto[] {
  const medios: Punto[] = [];
  let recorrido = 0;
  for (let i = 1; i < linea.length - 1; i++) {
    recorrido += largo(linea[i - 1], linea[i]);
    if (recorrido > desde && recorrido < hasta) medios.push(linea[i]);
  }
  return [puntoA(linea, desde), ...medios, puntoA(linea, hasta)];
}

/** Dónde empieza y termina cada cuadra de una calle, en metros desde su comienzo. */
export function limites(total: number, esquinas: number[]): number[] {
  const { minima, maxima, ideal } = CORTE;
  if (total < minima) return [];
  const puntos = [0];
  for (const d of [...esquinas].sort((a, b) => a - b)) {
    if (d - puntos[puntos.length - 1] >= minima && total - d >= minima) puntos.push(d);
  }
  puntos.push(total);
  return puntos.flatMap((fin, i) => {
    if (i === 0) return [0];
    const inicio = puntos[i - 1];
    const partes = fin - inicio > maxima ? Math.round((fin - inicio) / ideal) : 1;
    return Array.from({ length: partes }, (_, k) => inicio + ((fin - inicio) * (k + 1)) / partes);
  });
}

/** Solo las de tierra que caen dentro de un barrio. Las pavimentadas y sin dato cortan, y nada más. */
export function armarCuadras(calles: Calle[], barrios: { nombre: string; poligonos: Poligono[] }[]): Cuadra[] {
  const delMapa = calles.filter((c) => c.properties.k === "calle");
  const lineas = delMapa.map((c) => c.geometry.coordinates.map(aMetros));
  const grilla = new Map<string, Segmento[]>();
  lineas.forEach((linea, calle) => {
    for (let i = 1; i < linea.length; i++) {
      const segmento: Segmento = [calle, linea[i - 1], linea[i]];
      for (const celda of celdasDe(linea[i - 1], linea[i])) {
        if (!grilla.has(celda)) grilla.set(celda, []);
        grilla.get(celda)!.push(segmento);
      }
    }
  });

  const cuadras = new Map<string, Cuadra>();
  delMapa.forEach((c, i) => {
    if (c.properties.s !== "tierra") return;
    const linea = lineas[i];
    const total = linea.reduce((n, p, j) => (j === 0 ? 0 : n + largo(linea[j - 1], p)), 0);
    const bordes = limites(total, cruces(linea, i, grilla));
    for (let j = 1; j < bordes.length; j++) {
      const medio = aGrados(puntoA(linea, (bordes[j - 1] + bordes[j]) / 2));
      const barrio = barrios.find((b) => puntoEnPoligonos(medio, b.poligonos))?.nombre;
      if (!barrio) continue;
      const id = medio.join(",");
      // Dos líneas encimadas en el mapa son la misma cuadra.
      cuadras.set(id, { id, barrio, linea: tramo(linea, bordes[j - 1], bordes[j]).map(aGrados) });
    }
  });
  return [...cuadras.values()];
}
