import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { cerrarMes, negociar } from "../src/core/juego";
import { puntaje } from "../src/core/puntaje";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const tranquila = (): Estado => ({ ...partida(), reclamos: [], aprobacion: 60 });
const deLa = (e: Estado, partido: string) => e.concejo.filter((c) => c.partido === partido);
const prometer = (e: Estado) =>
  estadoDe(negociar(e, deLa(e, "ucr")[0].id, ["garita"], { tipo: "prestamo" }));

function esperarCastigo(antes: Estado, despues: Estado) {
  const [quien, companiero] = deLa(antes, "ucr").map((c) => c.id);
  const ajeno = deLa(antes, "lla")[0].id;
  // Además del castigo, los aliados se desgastan cada mes.
  const { desgasteMensual } = config.aliados;
  expect(despues.lealtades[quien]).toBe(antes.lealtades[quien] - 25 - desgasteMensual);
  expect(despues.lealtades[companiero]).toBe(antes.lealtades[companiero] - 10 - desgasteMensual);
  expect(despues.lealtades[ajeno]).toBe(antes.lealtades[ajeno]);
  expect(despues.aprobacion).toBe(antes.aprobacion - config.desgasteMensual - 4);
}

describe("romper una promesa", () => {
  it("cuesta lealtad, arrastra al bloque y baja la aprobación", () => {
    const antes = { ...prometer(tranquila()), mes: 3, reclamos: [] };
    antes.compromisos = antes.compromisos.map((c) => ({ ...c, venceMes: 3 }));
    esperarCastigo(antes, estadoDe(cerrarMes(antes)));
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
