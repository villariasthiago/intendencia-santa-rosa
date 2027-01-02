/** C1: el contador y lo que ya está resuelto. */
import { describe, expect, it } from "vitest";
import { cerrarMes, resolverReclamo } from "../src/core/juego";
import type { Estado, Reclamo } from "../src/core/tipos";
import { enMarcha, motivoDeVuelta, sinDecidir } from "../src/ui/linea";
import { marcadoresDe } from "../src/ui/marcadores";
import { estadoDe, partida } from "./ayudas";

const bache = (id: number, extra: Partial<Reclamo> = {}): Reclamo => ({
  id,
  plantillaId: "baches",
  barrio: "Centro",
  gravedad: "nuevo",
  ...extra,
});
const con = (reclamos: Reclamo[]): Estado => ({ ...partida(), reclamos, pendientes: [], agenda: [] });
const arreglo = { mesesRestantes: 2, aprobacion: 3 };

describe("contador y en marcha", () => {
  it("con 10 reclamos y 7 en arreglo, cuenta 3 y los otros 7 están en marcha", () => {
    const todos = Array.from({ length: 10 }, (_, i) => bache(i + 1, i < 7 ? { arreglo } : {}));
    expect(sinDecidir(todos)).toHaveLength(3);
    expect(enMarcha(todos)).toHaveLength(7);
  });

  it("un reclamo resuelto pasa a en marcha y deja de contar", () => {
    const e = estadoDe(resolverReclamo(con([bache(1, { gravedad: "protesta" })]), 1, "repavimentar"));
    expect(sinDecidir(e.reclamos)).toHaveLength(0);
    expect(enMarcha(e.reclamos).map((r) => r.id)).toEqual([1]);
    expect(motivoDeVuelta(e, e.reclamos[0])).toBeUndefined();
  });

  it("si la gestión falla, vuelve a contar y dice por qué", () => {
    const pedido = bache(900, { plantillaId: "colorado", arreglo: { mesesRestantes: 1, aprobacion: 3, gestion: true } });
    let fallo: Estado | undefined;
    for (let azar = 1; azar < 200 && !fallo; azar++) {
      const e = estadoDe(cerrarMes({ ...con([pedido]), azar }));
      if (e.reclamos.some((r) => r.id === 900 && !r.arreglo)) fallo = e;
    }
    const vuelto = fallo!.reclamos.find((r) => r.id === 900)!;
    expect(sinDecidir(fallo!.reclamos)).toContain(vuelto);
    expect(motivoDeVuelta(fallo!, vuelto)).toBe("Volvió: no prosperó la gestión.");
  });

  it("el parche vencido y la derivación sin respuesta dicen por qué", () => {
    const e = con([]);
    expect(motivoDeVuelta(e, bache(1, { volvio: true }))).toContain("el parche no aguantó");
    expect(motivoDeVuelta(e, bache(1, { derivado: true }))).toContain("la Provincia");
    expect(motivoDeVuelta(e, bache(1))).toBeUndefined();
  });

  it("en el mapa, lo que está en marcha va debajo de lo que falta decidir", () => {
    const [hecho, falta] = marcadoresDe(con([bache(1, { arreglo }), bache(2, { barrio: "Sur" })]));
    expect(hecho.orden).toBeLessThan(falta.orden);
    expect(hecho.clase).toContain("en-arreglo");
  });
});
