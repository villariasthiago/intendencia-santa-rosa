import { describe, expect, it } from "vitest";
import {
  armarPoligonos,
  puntoEnPoligonos,
  puntoInterior,
  redondear,
  simplificar,
  unirEnAnillos,
  type Anillo,
} from "../src/core/geo";

const cuadrado = (x: number, y: number, lado: number): Anillo => [
  [x, y],
  [x + lado, y],
  [x + lado, y + lado],
  [x, y + lado],
  [x, y],
];

describe("unirEnAnillos", () => {
  it("une tramos desordenados y dados vuelta", () => {
    const [anillo] = unirEnAnillos([
      [[0, 0], [1, 0]],
      [[0, 1], [1, 1]],
      [[1, 0], [1, 1]],
      [[0, 1], [0, 0]],
    ]);
    expect(anillo).toHaveLength(5);
    expect(anillo[0]).toEqual(anillo[4]);
  });

  it("separa anillos distintos", () => {
    expect(unirEnAnillos([cuadrado(0, 0, 1), cuadrado(5, 5, 1)])).toHaveLength(2);
  });

  it("avisa si un anillo no cierra", () => {
    expect(() => unirEnAnillos([[[0, 0], [1, 0]]])).toThrow("Anillo abierto");
  });
});

describe("polígonos", () => {
  const poligonos = armarPoligonos([cuadrado(0, 0, 10)], [cuadrado(4, 4, 2)]);

  it("respeta los huecos", () => {
    expect(puntoEnPoligonos([1, 1], poligonos)).toBe(true);
    expect(puntoEnPoligonos([5, 5], poligonos)).toBe(false);
    expect(puntoEnPoligonos([11, 1], poligonos)).toBe(false);
  });

  it("encuentra un punto interior en una forma de U", () => {
    const u: Anillo = [[0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3], [0, 0]];
    expect(puntoEnPoligonos(puntoInterior([u]), [[u]])).toBe(true);
  });
});

describe("tamaño", () => {
  it("redondea a 5 decimales", () => {
    expect(redondear([-64.123456789, -36.000004])).toEqual([-64.12346, -36]);
  });

  it("saca puntos casi alineados y conserva las esquinas", () => {
    expect(simplificar([[0, 0], [1, 0.001], [2, 0], [2, 2]], 0.01)).toEqual([
      [0, 0],
      [2, 0],
      [2, 2],
    ]);
  });
});
