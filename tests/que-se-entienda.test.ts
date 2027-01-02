/** F2: cuentas a la vista, y que lo mostrado sea lo que hace el motor. */
import { describe, expect, it } from "vitest";
import { areas } from "../src/core/areas";
import { cuentaDelVoto, votar } from "../src/core/concejo";
import { unidades } from "../src/core/municipio";
import { plantillas, type Estado } from "../src/core/tipos";
import funciones from "../src/data/funciones.json";
import { gastoDeAreas, gastoTotal, porMesYAnio } from "../src/ui/gasto";
import { ORDENANZAS, textoDelVoto } from "../src/ui/ordenanzas";
import { partida } from "./ayudas";

describe("gasto por área", () => {
  it("suma el total de ORGANIGRAMA.md", () => {
    expect(gastoTotal).toBeCloseTo(143034.3, 0);
  });

  it("da los montos por mes, sueldos y resto del plan", () => {
    const fila = (id: string) => {
      const a = gastoDeAreas.find((x) => x.id === id)!;
      return [a.mes, a.sueldos, a.resto].map((n) => Number(n.toFixed(1)));
    };
    expect(fila("intendencia")).toEqual([89.1, 78.5, 8.4]);
    expect(fila("gobierno")).toEqual([1134.4, 759.7, 296.7]);
    expect(fila("hacienda")).toEqual([3030.4, 2615, 328.9]);
    expect(fila("concejo")).toEqual([290.2, 281.7, 6.8]);
    expect(fila("emsu")).toEqual([3369.8, 1619.5, 1385.9]);
  });

  it("muestra siempre por mes y por año", () => {
    expect(porMesYAnio(10)).toBe("$10 M por mes · $120 M por año");
  });

  it("toda área y dirección dice qué hace", () => {
    for (const u of unidades) {
      expect(funciones.areas).toHaveProperty(u.id);
      for (const d of u.direcciones.filter((x) => x.nombre !== "Secretaría")) {
        expect(funciones.direcciones).toHaveProperty(d.id);
      }
    }
    expect(areas.length).toBeGreaterThan(0);
  });
});

describe("la cuenta del voto", () => {
  it("da el mismo voto que el motor en todos los casos", () => {
    const base = partida();
    for (const aprobacion of [20, 49, 50, 51, 80, 100]) {
      for (const lealtad of [0, 30, 49, 50, 65, 100]) {
        const e: Estado = {
          ...base,
          aprobacion,
          lealtades: Object.fromEntries(base.concejo.map((c) => [c.id, lealtad])),
        };
        for (const o of ORDENANZAS) {
          const { votos } = votar(e, o);
          for (const c of e.concejo) {
            const v = cuentaDelVoto(c, e, o);
            expect(v.total).toBe(v.lealtad + v.aprobacion + v.interes);
            expect(v.aFavor).toBe(votos.find((x) => x.concejalId === c.id)!.aFavor);
            expect(textoDelVoto(c, e, o).includes("Le faltan")).toBe(!v.aFavor);
          }
        }
      }
    }
  });

  it("avisa cuando el voto es por una promesa", () => {
    const e = partida();
    const c = e.concejo[0];
    const conPromesa: Estado = {
      ...e,
      compromisos: [{ concejalId: c.id, obraId: "sum", ordenanza: "prestamo", venceMes: 3, votado: false, cumplido: false }],
    };
    expect(textoDelVoto(c, conPromesa, { tipo: "prestamo" })).toContain("le prometiste");
  });
});

describe("lo que no depende solo del municipio", () => {
  it("cada reclamo ajeno dice por qué y de dónde sale", () => {
    for (const p of plantillas.filter((x) => x.ajeno)) {
      expect(p.porque, p.id).toBeTruthy();
      expect(p.fuente, p.id).toBeTruthy();
    }
  });
});
