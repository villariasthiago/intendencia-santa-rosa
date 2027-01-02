import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { puntoEnPoligonos } from "../src/core/geo";
import { crearLugares, poligonosDe } from "../src/ui/lugares";
import { corrimiento } from "../src/ui/vista";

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

  it("el nombre de cada barrio cae adentro de ese barrio", () => {
    for (const barrio of leer("barrios")) {
      const punto = lugares.centroDe(barrio.properties.nombre)!;
      expect(puntoEnPoligonos(punto, poligonosDe(barrio)), barrio.properties.nombre).toBe(true);
    }
    expect(lugares.centroDe("Parque Lineal")).toBeUndefined();
  });
});

describe("cartel del barrio", () => {
  it("se corre lo justo para no quedar tapado ni cortado", () => {
    expect(corrimiento(600, 100, 400, 1000)).toBe(0);
    expect(corrimiento(410, 100, 400, 1000)).toBe(48);
    expect(corrimiento(990, 100, 400, 1000)).toBe(-48);
    expect(corrimiento(300, 100, 400, 1000)).toBe(0);
  });
});
