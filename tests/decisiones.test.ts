/** C3: lo que se puede hacer con un reclamo, antes de confirmar. */
import { describe, expect, it } from "vitest";
import { plantillas, type Estado, type Reclamo } from "../src/core/tipos";
import { cifrasDe, opcionesDe, porUrgencia, salidasDe } from "../src/ui/decisiones";
import { estadoDe, partida } from "./ayudas";

const reclamo = (plantillaId: string, extra: Partial<Reclamo> = {}): Reclamo => ({
  id: 1,
  plantillaId,
  barrio: plantillas.find((p) => p.id === plantillaId)!.lugares[0],
  gravedad: "nuevo",
  ...extra,
});
const con = (r: Reclamo): Estado => ({ ...partida(), reclamos: [r], pendientes: [], caja: 9000 });

describe("decisiones", () => {
  it("mirar las opciones no gasta, y cada una cuesta lo que dice", () => {
    for (const p of plantillas) {
      const e = con(reclamo(p.id));
      const antes = JSON.stringify(e);
      const todas = [...opcionesDe(e, e.reclamos[0]), ...salidasDe(e, e.reclamos[0])];
      expect(JSON.stringify(e)).toBe(antes);
      expect(new Set(todas.map((d) => d.id)).size).toBe(todas.length);
      for (const d of todas) expect(e.caja - estadoDe(d.aplicar()).caja, `${p.id}: ${d.id}`).toBe(d.costo);
    }
  });

  it("ordena por urgencia y deja afuera lo que ya está en arreglo", () => {
    const lista = porUrgencia([
      reclamo("baches", { id: 1 }),
      reclamo("baches", { id: 2, gravedad: "grave" }),
      reclamo("baches", { id: 3, gravedad: "protesta" }),
      reclamo("baches", { id: 4, arreglo: { mesesRestantes: 1, aprobacion: 1 } }),
    ]);
    expect(lista.map((r) => r.id)).toEqual([3, 2, 1]);
  });

  it("ante la Provincia están las tres formas", () => {
    const e = con(reclamo("sin-agua"));
    expect(opcionesDe(e, e.reclamos[0]).map((d) => d.id)).toEqual(["cisterna", "gestionar", "las-dos"]);
  });
});

describe("cifras de una opción", () => {
  it("sin costo dice Gratis y sin efecto no dice aprobación", () => {
    expect(cifrasDe(0, 0)).toEqual({ costo: "Gratis", aprobacion: "" });
    expect(cifrasDe(40, -1)).toEqual({ costo: "$40 M", aprobacion: "−1 aprob." });
  });
});
