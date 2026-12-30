import { describe, expect, it } from "vitest";
import { alcanza, cuotas, detalleDeIngresos, factorDePrecios, gastosFijos, ingresos } from "../src/core/caja";
import { config } from "../src/core/config";
import { cerrarMes } from "../src/core/juego";
import { estadoDe, partida } from "./ayudas";

describe("caja", () => {
  it("el primer mes no tiene inflación", () => {
    const sumar = (o: object) => Math.round(Object.values(o).reduce((a, b) => a + b, 0));
    expect(factorDePrecios(1)).toBe(1);
    expect(ingresos(partida())).toBe(sumar(config.ingresos));
    expect(gastosFijos(partida())).toBe(sumar(config.gastos));
  });

  it("arranca con los montos del Presupuesto 2027 divididos por 12", () => {
    // RECAUDACION.md, tabla "Escala mensual 2027".
    expect(Math.abs(ingresos(partida()) - 11919.5)).toBeLessThanOrEqual(1);
    const obrasYBienesDeCapital = 677 + 158;
    expect(Math.abs(gastosFijos(partida()) + obrasYBienesDeCapital - 11919.5)).toBeLessThanOrEqual(1);
  });

  it("el superávit de años anteriores entra solo el primer año", () => {
    const en = (mes: number) => detalleDeIngresos({ ...partida(), mes }).superavit;
    expect(en(12)).toBeGreaterThan(0);
    expect(en(13)).toBe(0);
  });

  it("ingresos y gastos suben con la inflación", () => {
    const despues = { ...partida(), mes: config.mesesDeMandato };
    expect(gastosFijos(despues)).toBeGreaterThan(gastosFijos(partida()));
    expect(ingresos(despues)).toBeGreaterThan(ingresos(partida()));
  });

  it("subir las tasas aumenta los ingresos", () => {
    const subidas = { ...partida(), subasDeTasas: 1 };
    expect(ingresos(subidas) - ingresos(partida())).toBeCloseTo(
      config.ingresos.tasas * config.tasas.suba,
      -1,
    );
  });

  it("cierra el mes sumando ingresos y restando gastos y cuotas", () => {
    const antes = { ...partida(), cuotasDePrestamo: 3, cuotaDePrestamo: config.prestamo.cuota };
    const despues = estadoDe(cerrarMes(antes));
    expect(despues.caja).toBe(
      antes.caja + ingresos(antes) - gastosFijos(antes) - config.prestamo.cuota,
    );
    expect(cuotas(antes)).toBe(config.prestamo.cuota);
    expect(despues.cuotasDePrestamo).toBe(2);
  });

  it("permite gastar hasta el descubierto máximo", () => {
    expect(alcanza(0, config.descubiertoMaximo)).toBe(true);
    expect(alcanza(0, config.descubiertoMaximo + 1)).toBe(false);
  });
});
