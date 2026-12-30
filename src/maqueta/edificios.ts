/** Achica los edificios de Overture y completa la altura cuando falta. */
import { azar } from "../core/azar.ts";
import type { Punto } from "../core/geo.ts";
import { origenDe, sectorDe } from "./zona.ts";

const METROS_POR_GRADO = 111_320;
const COLORES = 6;
const SUPERFICIE_MINIMA = 12; // m²: por debajo son errores de detección o casillas

interface Crudo {
  properties?: { height?: number | null; num_floors?: number | null } | null;
  geometry: { type: string; coordinates: any };
}
export interface Edificio {
  type: "Feature";
  /** h: altura en metros. c: color de techo, ficticio. */
  properties: { h: number; c: number };
  geometry: { type: "Polygon"; coordinates: Punto[][] };
}

/** Superficie aproximada de un anillo, en m². */
export function superficie(anillo: Punto[]): number {
  const escala = METROS_POR_GRADO ** 2 * Math.cos((anillo[0][1] * Math.PI) / 180);
  let suma = 0;
  for (let i = 1; i < anillo.length; i++) {
    const [ax, ay] = anillo[i - 1];
    const [bx, by] = anillo[i];
    // Relativo al primer punto, para no perder precisión.
    suma +=
      (ax - anillo[0][0]) * (by - anillo[0][1]) - (bx - anillo[0][0]) * (ay - anillo[0][1]);
  }
  return (Math.abs(suma) / 2) * escala;
}

const seisDecimales = (n: number) => Math.round(n * 1e6) / 1e6;

export function compactarEdificios(crudos: Crudo[]) {
  const edificios: Edificio[] = [];
  let conAltura = 0;
  let semilla = 2027;
  for (const { properties, geometry } of crudos) {
    const poligonos: number[][][][] =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.type === "MultiPolygon"
          ? geometry.coordinates
          : [];
    const altura = properties?.height || (properties?.num_floors ?? 0) * 3;
    for (const poligono of poligonos) {
      const anillos = poligono.map((a) =>
        a.map(([x, y]): Punto => [seisDecimales(x), seisDecimales(y)]),
      );
      const metros = superficie(anillos[0]);
      if (metros < SUPERFICIE_MINIMA) continue;
      const [a, s1] = azar(semilla);
      const [c, s2] = azar(s1);
      semilla = s2;
      if (altura > 0) conAltura++;
      // Sin dato: altura inventada según el tamaño.
      const inventada = metros < 40 ? 2.6 : metros < 500 ? 3 + a * 1.4 : 5 + a * 2;
      edificios.push({
        type: "Feature",
        properties: {
          h: Math.round((altura > 0 ? altura : inventada) * 10) / 10,
          c: Math.floor(c * COLORES),
        },
        geometry: { type: "Polygon", coordinates: anillos },
      });
    }
  }
  return { edificios, conAltura };
}

/**
 * Un edificio en pocos números: altura en decímetros, color y cada anillo como diferencias
 * en millonésimas de grado. Ocupa mucho menos que el GeoJSON.
 */
export type Compacto = [altura: number, color: number, ...anillos: number[][]];

const MICRO = 1e6;

export function porSectores(edificios: Edificio[]): Map<string, Compacto[]> {
  const sectores = new Map<string, Compacto[]>();
  for (const { properties, geometry } of edificios) {
    const sector = sectorDe(...geometry.coordinates[0][0]);
    const [ox, oy] = origenDe(sector);
    const anillos = geometry.coordinates.map((anillo) => {
      let [px, py] = [0, 0];
      // El último punto repite al primero: no se guarda.
      return anillo.slice(0, -1).flatMap(([lon, lat]) => {
        const x = Math.round((lon - ox) * MICRO);
        const y = Math.round((lat - oy) * MICRO);
        const salto = [x - px, y - py];
        [px, py] = [x, y];
        return salto;
      });
    });
    if (!sectores.has(sector)) sectores.set(sector, []);
    sectores.get(sector)!.push([Math.round(properties.h * 10), properties.c, ...anillos]);
  }
  return sectores;
}

export function abrirSector(sector: string, compactos: Compacto[]): Edificio[] {
  const [ox, oy] = origenDe(sector);
  return compactos.map(([altura, color, ...anillos]) => ({
    type: "Feature",
    properties: { h: altura / 10, c: color },
    geometry: {
      type: "Polygon",
      coordinates: anillos.map((saltos) => {
        const puntos: Punto[] = [];
        let [x, y] = [0, 0];
        for (let i = 0; i < saltos.length; i += 2) {
          x += saltos[i];
          y += saltos[i + 1];
          puntos.push([ox + x / MICRO, oy + y / MICRO]);
        }
        return [...puntos, puntos[0]];
      }),
    },
  }));
}
