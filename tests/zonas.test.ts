import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { puntoEnPoligonos, type Poligono, type Punto } from "../src/core/geo";

const leer = (capa: string) =>
  JSON.parse(readFileSync(new URL(`../public/geo/${capa}.geojson`, import.meta.url), "utf8"))
    .features;
const zonas: any[] = leer("zonas");
const barrios: string[] = leer("barrios").map((f: any) => f.properties.nombre);
const puntos = (c: any): Punto[] => (typeof c[0] === "number" ? [c] : c.flatMap(puntos));

describe("zonas del mapa", () => {
  it("incluye la laguna y el Parque Lineal, sin repetir nombres ni pisar los de barrios", () => {
    const nombres = zonas.map((f) => f.properties.nombre);
    expect(nombres).toContain("Laguna Don Tomás");
    expect(nombres).toContain("Parque Lineal");
    expect(new Set(nombres).size).toBe(nombres.length);
    expect(nombres.filter((n) => barrios.includes(n))).toEqual([]);
  });

  it("tiene coordenadas en Santa Rosa", () => {
    for (const f of zonas) {
      for (const [lon, lat] of puntos(f.geometry.coordinates)) {
        expect(lon > -64.5 && lon < -64.1 && lat > -36.8 && lat < -36.45).toBe(true);
      }
    }
  });

  it("la zona de la laguna contiene a la Isla de los Niños", () => {
    const laguna = zonas.find((f) => f.properties.nombre === "Laguna Don Tomás");
    const bordes = (laguna.geometry.coordinates as Poligono[]).map(([borde]) => [borde]);
    const isla = leer("plazas").find((f: any) => f.properties.nombre === "Isla de los Niños");
    expect(puntoEnPoligonos(isla.geometry.coordinates[0][0], bordes)).toBe(true);
  });
});
