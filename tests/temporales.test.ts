import { describe, expect, it } from "vitest";
import { gastosFijos } from "../src/core/caja";
import { config } from "../src/core/config";
import { barriosQueSeInundan, eventosDelMes, hayTemporada } from "../src/core/eventos";
import { deserializar, serializar } from "../src/core/guardado";
import { cambiarMantenimiento, cerrarMes, iniciarObra, negociar } from "../src/core/juego";
import { cuotaDe } from "../src/core/obras";
import type { Estado, ObraEnMarcha } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], aprobacion: 60 });
const hecha = (obraId: string, cuotas = 6): ObraEnMarcha => ({
  obraId,
  cuota: 1,
  cuotasPagadas: cuotas,
  terminada: true,
});
/** Anegados en muchas partidas distintas, en el mes pedido. */
function anegados(base: Estado, mes: number) {
  const casos = Array.from({ length: 200 }, (_, i) => eventosDelMes({ ...base, mes, azar: i + 1 }));
  return casos.map((e) => e.reclamos.filter((r) => r.plantillaId === "anegamiento").length);
}

describe("temporales", () => {
  it("solo caen en temporada", () => {
    expect(hayTemporada(1)).toBe(true);
    expect(hayTemporada(7)).toBe(false);
    expect(Math.max(...anegados(limpio(), 7))).toBe(0);
    expect(new Set(anegados(limpio(), 13))).toEqual(new Set([0, 3]));
  });

  it("el mantenimiento y las obras reducen el daño", () => {
    const base = limpio();
    const conMantenimiento = { ...base, mesesDeMantenimiento: config.mantenimiento.mesesParaProteger };
    expect(barriosQueSeInundan(base)).toBe(3);
    expect(barriosQueSeInundan(conMantenimiento)).toBe(2);
    expect(barriosQueSeInundan({ ...conMantenimiento, obras: [hecha("canales")] })).toBe(1);
    expect(barriosQueSeInundan({ ...base, obras: [hecha("desague", 8)] })).toBe(0);
  });

  it("el mantenimiento se paga y protege recién al tercer mes seguido", () => {
    let e = estadoDe(cambiarMantenimiento(limpio()));
    expect(gastosFijos(e)).toBe(gastosFijos(limpio()) + config.mantenimiento.costo);
    for (let i = 1; i <= 3; i++) {
      expect(barriosQueSeInundan(e)).toBe(3);
      e = estadoDe(cerrarMes(e));
    }
    expect(barriosQueSeInundan(e)).toBe(2);
    expect(deserializar(serializar(e))).toEqual(e);
    const cortado = estadoDe(cerrarMes(estadoDe(cambiarMantenimiento(e))));
    expect(cortado.mesesDeMantenimiento).toBe(0);
  });
});

describe("obras de ciudad y relleno", () => {
  it("no llevan barrio, se hacen una vez y no se prometen en el Concejo", () => {
    const e = estadoDe(iniciarObra(limpio(), "canales"));
    expect(e.obras[0].barrio).toBeUndefined();
    expect(iniciarObra(e, "canales").ok).toBe(false);
    expect(negociar(limpio(), e.aliados[0], ["relleno"]).ok).toBe(false);
    expect(deserializar(serializar(e))).toEqual(e);
  });

  it("sin la cava, el relleno vuelve a dar problemas", () => {
    const hay = (e: Estado) => eventosDelMes(e).reclamos.some((r) => r.plantillaId === "relleno");
    expect(hay({ ...limpio(), mes: 6 })).toBe(true);
    expect(hay({ ...limpio(), mes: 18 })).toBe(true);
    expect(hay({ ...limpio(), mes: 18, obras: [hecha("relleno")] })).toBe(false);
  });
});

describe("fondos provinciales", () => {
  const gestionando = (azar: number): Estado => ({
    ...limpio(),
    azar,
    reclamos: [
      {
        id: 900,
        plantillaId: "fondos",
        barrio: "Toda la ciudad",
        gravedad: "nuevo",
        arreglo: { mesesRestantes: 1, aprobacion: 2, gestion: true },
      },
    ],
  });

  it("se consiguen solo si la gestión sale bien", () => {
    const logrados = new Set<boolean>();
    for (let azar = 1; azar <= 40; azar++) {
      const despues = estadoDe(cerrarMes(gestionando(azar)));
      const sigue = despues.reclamos.some((r) => r.id === 900);
      expect(despues.fondosProvinciales).toBe(!sigue);
      logrados.add(despues.fondosProvinciales);
    }
    expect(logrados.size).toBe(2);
  });

  it("abaratan canales y desagüe, y nada más", () => {
    expect(cuotaDe("canales", 1, true)).toBe(cuotaDe("canales", 1) * 0.75);
    expect(cuotaDe("desague", 1, true)).toBeLessThan(cuotaDe("desague", 1));
    expect(cuotaDe("relleno", 1, true)).toBe(cuotaDe("relleno", 1));
  });
});

describe("asfalto por etapas", () => {
  const conPavimento = (cuotasPagadas: number): Estado => ({
    ...limpio(),
    mes: 7,
    reclamos: [
      { id: 1, plantillaId: "baches", barrio: "Congreso", gravedad: "nuevo" },
      { id: 2, plantillaId: "asfalto", barrio: "Sur", gravedad: "nuevo" },
      { id: 3, plantillaId: "tierra", barrio: "Esperanza", gravedad: "nuevo" },
    ],
    obras: [{ obraId: "pavimento", cuota: 1, cuotasPagadas, terminada: false }],
  });
  const quedan = (cuotas: number) =>
    estadoDe(cerrarMes(conPavimento(cuotas)))
      .reclamos.filter((r) => r.id <= 3)
      .map((r) => r.id);

  it("cada tramo se lleva lo suyo", () => {
    expect(quedan(2)).toEqual([1, 2, 3]);
    expect(quedan(3)).toEqual([2, 3]);
    expect(quedan(6)).toEqual([3]);
    expect(quedan(9)).toEqual([]);
  });
});
