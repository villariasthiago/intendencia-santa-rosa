import { describe, expect, it } from "vitest";
import { armarDiario } from "../src/core/diario";
import { cerrarMes, proponerOrdenanza } from "../src/core/juego";
import type { Resumen, Suceso } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const resumen = (sucesos: Suceso[] = [], extra: Partial<Resumen> = {}): Resumen => ({
  mes: 1,
  ingresos: 100,
  gastos: 90,
  cuotas: 0,
  cambioDeAprobacion: 0,
  caja: 10,
  aprobacion: 50,
  sucesos,
  ...extra,
});
const suceso = (tipo: Suceso["tipo"], detalle: string): Suceso => ({ tipo, detalle, texto: tipo });

describe("diario", () => {
  it("una protesta le gana a una inauguración", () => {
    const edicion = armarDiario(
      resumen([suceso("inauguracion", "Playón"), suceso("protesta", "Centro")]),
    );
    expect(edicion.titular).toContain("Centro");
    expect(edicion.notas).toHaveLength(2);
  });

  it("sin novedades habla de calma, y con la caja en rojo lo dice", () => {
    expect(armarDiario(resumen()).titular).toMatch(/tranquilo|novedades/);
    expect(armarDiario(resumen([], { caja: -1 })).titular).toContain("rojo");
  });

  it("el final manda sobre todo lo demás", () => {
    const edicion = armarDiario(resumen([suceso("protesta", "Centro")]), { motivo: "caja" });
    expect(edicion.titular).toContain("intervenido");
  });

  it("nunca queda un hueco sin completar", () => {
    const tipos = ["protesta", "promesaRota", "aprobada", "rechazada", "vuelta"] as const;
    for (const tipo of tipos) {
      for (const mes of [1, 2]) {
        const { titular } = armarDiario(resumen([suceso(tipo, "X")], { mes }));
        expect(titular).not.toContain("{");
        expect(titular).toContain("X");
      }
    }
  });

  it("la votación del mes sale en el diario", () => {
    const votacion = proponerOrdenanza(partida(), { tipo: "tasas" });
    if (!votacion.ok) throw new Error(votacion.motivo);
    const cerrado = estadoDe(cerrarMes(votacion.estado));
    expect(cerrado.resumen!.sucesos[0].texto).toMatch(/El Concejo (aprobó|rechazó): Suba de tasas/);
    expect(cerrado.novedades.every((s) => s.tipo === "vuelta")).toBe(true);
  });
});
