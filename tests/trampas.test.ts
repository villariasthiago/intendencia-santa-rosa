import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { cerrarMes, negociar } from "../src/core/juego";
import { puntaje } from "../src/core/puntaje";
import { concejales, type Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const tranquila = (): Estado => ({ ...partida(), reclamos: [], aprobacion: 60 });
const prometer = (e: Estado) => estadoDe(negociar(e, "c9", "garita", { tipo: "prestamo" }));

/** c9 es del bloque "cuentas", junto con c10 y c11. */
function esperarCastigo(antes: Estado, despues: Estado) {
  expect(despues.lealtades.c9).toBe(antes.lealtades.c9 - 25);
  expect(despues.lealtades.c10).toBe(antes.lealtades.c10 - 10);
  expect(despues.lealtades.c1).toBe(antes.lealtades.c1);
  expect(despues.aprobacion).toBe(antes.aprobacion - config.desgasteMensual - 4);
}

describe("romper una promesa", () => {
  it("cuesta lealtad, arrastra al bloque y baja la aprobación", () => {
    const antes = { ...prometer(tranquila()), mes: 3, reclamos: [] };
    antes.compromisos = antes.compromisos.map((c) => ({ ...c, venceMes: 3 }));
    esperarCastigo(antes, estadoDe(cerrarMes(antes)));
    expect(concejales.find((c) => c.id === "c10")!.bloque).toBe("cuentas");
  });

  it("también se cobra si el mandato termina antes del plazo", () => {
    const antes = prometer({ ...tranquila(), mes: config.mesesDeMandato });
    const final = estadoDe(cerrarMes(antes));
    esperarCastigo(antes, final);
    expect(final.compromisos).toHaveLength(0);
  });
});

describe("préstamo de último momento", () => {
  it("no sube el puntaje", () => {
    const sin = { ...tranquila(), mes: config.mesesDeMandato, caja: 500 };
    const con = {
      ...sin,
      caja: sin.caja + config.prestamo.monto,
      cuotasDePrestamo: config.prestamo.cuotas,
      cuotaDePrestamo: config.prestamo.cuota,
    };
    expect(puntaje(con)).toBeLessThanOrEqual(puntaje(sin));
  });
});
