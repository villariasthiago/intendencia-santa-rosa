import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { cerrarMes, negociar } from "../src/core/juego";
import { puntaje } from "../src/core/puntaje";
import { concejales, type Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const tranquila = (): Estado => ({ ...partida(), reclamos: [], aprobacion: 60 });
const prometer = (e: Estado) => estadoDe(negociar(e, "c6", "garita", { tipo: "prestamo" }));

/** c6 es de la UCR, junto con c7 y c8. */
function esperarCastigo(antes: Estado, despues: Estado) {
  expect(despues.lealtades.c6).toBe(antes.lealtades.c6 - 25);
  expect(despues.lealtades.c7).toBe(antes.lealtades.c7 - 10);
  expect(despues.lealtades.c1).toBe(antes.lealtades.c1);
  expect(despues.aprobacion).toBe(antes.aprobacion - config.desgasteMensual - 4);
}

describe("romper una promesa", () => {
  it("cuesta lealtad, arrastra al bloque y baja la aprobación", () => {
    const antes = { ...prometer(tranquila()), mes: 3, reclamos: [] };
    antes.compromisos = antes.compromisos.map((c) => ({ ...c, venceMes: 3 }));
    esperarCastigo(antes, estadoDe(cerrarMes(antes)));
    expect(concejales.find((c) => c.id === "c7")!.partido).toBe("ucr");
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
