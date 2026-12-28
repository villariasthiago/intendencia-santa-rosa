import { describe, expect, it } from "vitest";
import { bloques, concejales, obras, plantillas } from "../src/core/tipos";

const unicos = (ids: string[]) => new Set(ids).size === ids.length;

describe("datos del juego", () => {
  it("tienen ids únicos", () => {
    for (const lista of [plantillas, obras, concejales, bloques]) {
      expect(unicos(lista.map((x) => x.id))).toBe(true);
    }
  });

  it("cada reclamo tiene 2 o 3 opciones, de la más barata a la más cara", () => {
    for (const { opciones } of plantillas) {
      expect([2, 3]).toContain(opciones.length);
      const costos = opciones.map((o) => o.costo);
      expect(costos).toEqual([...costos].sort((a, b) => a - b));
      expect(unicos(opciones.map((o) => o.id))).toBe(true);
    }
  });

  it("solo la opción más barata es temporal, y se hace en el acto", () => {
    for (const { opciones } of plantillas) {
      const [barata, ...deFondo] = opciones;
      expect([2, 3]).toContain(barata.vuelveEn);
      expect(barata.meses).toBe(0);
      for (const o of deFondo) expect(o.vuelveEn).toBeUndefined();
    }
  });

  it("cubren los 10 tipos de reclamo", () => {
    expect(new Set(plantillas.map((p) => p.tipo)).size).toBe(10);
  });

  it("hay 3 bloques y cada concejal pertenece a uno", () => {
    expect(bloques).toHaveLength(3);
    for (const c of concejales) expect(bloques.map((b) => b.id)).toContain(c.bloque);
  });
});
