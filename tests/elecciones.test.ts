import { describe, expect, it } from "vitest";
import { repartirBancas } from "../src/core/elecciones";

const listas = (...votos: number[]) => votos.map((v) => ({ nombre: String(v), votos: v }));

describe("reparto D'Hondt", () => {
  // Resultados reales de concejales de Santa Rosa, usados solo para verificar la cuenta.
  it.each([
    [2015, 88666, [28024, 16959, 5525, 5209, 1273, 986, 467], [6, 4, 1, 1, 0, 0, 0]],
    [2019, 90434, [32281, 16971, 5957, 2313, 1710, 1131], [7, 4, 1, 0, 0, 0]],
    [2023, 93718, [26864, 23645, 5919, 1544, 1425, 1154, 691], [6, 5, 1, 0, 0, 0, 0]],
  ])("reproduce %i", (_, padron, votos, esperado) => {
    expect(repartirBancas(listas(...votos), padron * 0.03, 12)).toEqual(esperado);
  });

  it("con dos listas, 45 a 38 da 7-5 y 45 a 41 da 6-6", () => {
    expect(repartirBancas(listas(45, 38), 3, 12)).toEqual([7, 5]);
    expect(repartirBancas(listas(45, 41), 3, 12)).toEqual([6, 6]);
  });

  it("deja afuera a quien no llega al piso, y el empate lo gana la más votada", () => {
    expect(repartirBancas(listas(100, 29), 30, 3)).toEqual([3, 0]);
    expect(repartirBancas(listas(50, 100), 0, 2)).toEqual([0, 2]);
  });
});
