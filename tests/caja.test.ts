import { describe, expect, it } from "vitest";
import { alcanza, cuotas, factorDePrecios, gastosFijos, ingresos } from "../src/core/caja";
import { config } from "../src/core/config";
import { cerrarMes } from "../src/core/juego";
import { estadoDe, partida } from "./ayudas";

describe("caja", () => {
  it("el primer mes no tiene inflación", () => {
    const { coparticipacion, tasas, transferencias } = config.ingresos;
    expect(factorDePrecios(1)).toBe(1);
    expect(ingresos(partida())).toBe(coparticipacion + tasas + transferencias);
    expect(gastosFijos(partida())).toBe(config.gastos.sueldos + config.gastos.servicios);
  });

  it("ingresos y gastos suben con la inflación", () => {
    const despues = { ...partida(), mes: config.mesesDeMandato };
    expect(gastosFijos(despues)).toBeGreaterThan(gastosFijos(partida()));
    expect(ingresos(despues)).toBeGreaterThan(ingresos(partida()));
  });

  it("subir las tasas aumenta los ingresos", () => {
    const subidas = { ...partida(), subasDeTasas: 1 };
    expect(ingresos(subidas) - ingresos(partida())).toBe(config.ingresos.tasas * config.tasas.suba);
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
