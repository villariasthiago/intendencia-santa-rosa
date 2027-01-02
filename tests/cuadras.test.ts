import { describe, expect, it } from "vitest";
import type { Punto } from "../src/core/geo";
import { armarCuadras, limites } from "../src/maqueta/cuadras";
import type { Calle } from "../src/maqueta/entorno";

const calle = (coordinates: Punto[], s?: "tierra" | "firme"): Calle => ({
  type: "Feature",
  properties: { k: "calle", a: 7.5, ...(s && { s }) },
  geometry: { type: "LineString", coordinates },
});
const barrio = {
  nombre: "Centro",
  poligonos: [[[[-64.3, -36.7], [-64.2, -36.7], [-64.2, -36.6], [-64.3, -36.6], [-64.3, -36.7]] as Punto[]]],
};
/** Unos 100 m de ancho en grados. */
const CUADRA = 0.00112;
const transversal = (x: number, s?: "firme") =>
  calle([[x, -36.6205], [x, -36.6195]], s);

describe("cuadras", () => {
  const larga = calle([[-64.25, -36.62], [-64.25 + CUADRA * 3, -36.62]], "tierra");

  it("corta en las esquinas, aunque la otra calle sea pavimentada o no tenga dato", () => {
    const calles = [larga, transversal(-64.25 + CUADRA, "firme"), transversal(-64.25 + CUADRA * 2)];
    const cuadras = armarCuadras(calles, [barrio]);
    expect(cuadras.map((c) => c.barrio)).toEqual(["Centro", "Centro", "Centro"]);
    expect(new Set(cuadras.map((c) => c.id)).size).toBe(3);
  });

  it("no ofrece calles pavimentadas, sin dato ni fuera de los barrios", () => {
    const linea = larga.geometry.coordinates;
    expect(armarCuadras([calle(linea, "firme"), calle(linea)], [barrio])).toEqual([]);
    expect(armarCuadras([calle([[-64.5, -36.62], [-64.499, -36.62]], "tierra")], [barrio])).toEqual([]);
  });

  it("parte los pedazos largos y une los muy cortos", () => {
    expect(limites(400, [])).toEqual([0, 100, 200, 300, 400]);
    expect(limites(210, [100, 110])).toEqual([0, 100, 210]);
    expect(limites(130, [110])).toEqual([0, 130]);
    expect(limites(20, [])).toEqual([]);
  });
});
