import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { crearLugares } from "../src/ui/lugares";

const leer = (capa: string) =>
  JSON.parse(readFileSync(new URL(`../public/geo/${capa}.geojson`, import.meta.url), "utf8"))
    .features;
const lugares = crearLugares(leer("barrios"), leer("zonas"));

describe("lugares del mapa", () => {
  it("cada marcador cae en su barrio o zona, y lo de toda la ciudad no lleva", () => {
    expect(lugares.barrioEn(lugares.puntoDe("Centro", 7)!)).toBe("Centro");
    expect(lugares.zonaEn(lugares.puntoDe("Parque Lineal", 7)!)).toBe("Parque Lineal");
    expect(lugares.puntoDe("Vías del ferrocarril", 7)).toBeDefined();
    expect(lugares.puntoDe("Toda la ciudad", 7)).toBeUndefined();
  });
});
