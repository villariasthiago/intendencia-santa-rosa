import { describe, expect, it } from "vitest";
import { partidos, obras, plantillas } from "../src/core/tipos";
import candidatos from "../src/data/candidatos.json";
import { opcionesDelReclamo } from "../src/core/reclamos";

const unicos = (ids: string[]) => new Set(ids).size === ids.length;

describe("datos del juego", () => {
  it("tienen ids únicos", () => {
    for (const lista of [plantillas, obras, partidos]) {
      expect(unicos(lista.map((x) => x.id))).toBe(true);
    }
  });

  it("cada reclamo tiene 2 o 3 opciones, de la más barata a la más cara", () => {
    for (const { id } of plantillas) {
      const opciones = opcionesDelReclamo({ id: 1, plantillaId: id, barrio: "Centro", gravedad: "nuevo" });
      expect([2, 3]).toContain(opciones.length);
      // Gestionar ante otro cuesta poco, pero tarda y puede fallar.
      const costos = opciones.filter((o) => !("gestion" in o)).map((o) => o.costo);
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

  it("cubren los tipos de reclamo iniciales que tienen fuente", () => {
    const tipos = new Set(plantillas.map((p) => p.tipo));
    // Arbolado quedó afuera: no hay un problema publicado con barrio.
    for (const t of ["baches", "calles de tierra", "luminarias", "agua", "cloacas", "anegamientos", "basura", "transporte", "plazas"]) {
      expect(tipos).toContain(t);
    }
  });

  it("cada partido tiene 6 candidatas y 6 candidatos, sin nombres repetidos", () => {
    expect(Object.keys(candidatos).sort()).toEqual(partidos.map((p) => p.id).sort());
    const listas = Object.values(candidatos);
    for (const { mujeres, varones } of listas) {
      expect([mujeres.length, varones.length]).toEqual([6, 6]);
    }
    expect(unicos(listas.flatMap((l) => [...l.mujeres, ...l.varones]).map((p) => p.nombre))).toBe(true);
  });
});
