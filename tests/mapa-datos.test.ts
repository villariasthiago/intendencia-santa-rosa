import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const carpeta = new URL("../public/geo/", import.meta.url);
const leer = (capa: string) =>
  JSON.parse(readFileSync(new URL(`${capa}.geojson`, carpeta), "utf8")).features;
const puntos = (c: any): number[][] => (typeof c[0] === "number" ? [c] : c.flatMap(puntos));

const CAPAS = [
  "limite",
  "barrios",
  "agua",
  "plazas",
  "calles-residenciales",
  "calles-principales",
];

describe("mapa guardado", () => {
  it.each(CAPAS)("%s tiene elementos con coordenadas en la zona de Santa Rosa", (capa) => {
    const features = leer(capa);
    expect(features.length).toBeGreaterThan(0);
    for (const f of features) {
      for (const [lon, lat] of puntos(f.geometry.coordinates)) {
        expect(lon).toBeGreaterThan(-64.5);
        expect(lon).toBeLessThan(-64.1);
        expect(lat).toBeGreaterThan(-36.8);
        expect(lat).toBeLessThan(-36.45);
      }
    }
  });

  it.each(["limite", "barrios", "agua"])("%s tiene anillos cerrados", (capa) => {
    for (const { geometry } of leer(capa)) {
      const poligonos =
        geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
      for (const anillo of poligonos.flat()) {
        expect(anillo.length).toBeGreaterThanOrEqual(4);
        expect(anillo[0]).toEqual(anillo[anillo.length - 1]);
      }
    }
  });

  it("cada barrio tiene un nombre único", () => {
    const nombres: string[] = leer("barrios").map((f: any) => f.properties.nombre);
    expect(nombres.every(Boolean)).toBe(true);
    expect(new Set(nombres).size).toBe(nombres.length);
    expect(nombres).toContain("Centro");
  });

  it("incluye la Laguna Don Tomás", () => {
    expect(leer("agua").map((f: any) => f.properties.nombre)).toContain("Laguna Don Tomás");
  });

  it("pesa menos de 1 MB en total", () => {
    const total = readdirSync(carpeta).reduce(
      (suma, archivo) => suma + statSync(new URL(archivo, carpeta)).size,
      0,
    );
    expect(total).toBeLessThan(1024 * 1024);
  });
});
