import { describe, expect, it } from "vitest";
import * as a from "../src/core/areas";
import { gastosFijos, ingresos } from "../src/core/caja";
import { reglaDe } from "../src/core/concejo";
import { config } from "../src/core/config";
import { deserializar, serializar } from "../src/core/guardado";
import { cambiarMtm, cerrarMes, proponerOrdenanza } from "../src/core/juego";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], aprobacion: 60 });
const presupuesto = { tipo: "presupuesto", suba: false } as const;
const conVotos = (e: Estado, cuantos: number): Estado => ({
  ...e,
  aprobacion: 50,
  lealtades: Object.fromEntries(e.concejo.map((c, i) => [c.id, i < cuantos ? 100 : 0])),
});

describe("áreas", () => {
  it("suman los bienes y servicios, transferencias y deuda de 2027", () => {
    const total = a.areas.reduce((n, x) => n + x.monto, 0);
    const { bienesYServicios, transferencias, deuda } = config.gastos;
    expect(total).toBeCloseTo(bienesYServicios + transferencias + deuda, 0);
  });

  it("mover plata no cambia la caja", () => {
    const e = a.moverPlata(limpio(), "emsu", "obras");
    expect(a.nivelDe(e, "emsu")).toBeLessThan(0);
    expect(a.nivelDe(e, "obras")).toBeGreaterThan(0);
    expect(a.ajusteDeAreas(e.areas)).toBeCloseTo(0, 6);
    expect(gastosFijos(e)).toBe(gastosFijos(limpio()));
    expect(deserializar(serializar(e))).toEqual(e);
  });

  it("no deja pasarse de los topes ni tocar Tesorería o el Concejo", () => {
    let e = limpio();
    for (let i = 0; i < 10; i++) e = a.moverPlata(e, "emsu", "obras");
    expect(a.nivelDe(e, "obras")).toBeCloseTo(config.areas.aumentoMaximo);
    expect(a.nivelDe(e, "emsu")).toBeGreaterThanOrEqual(-config.areas.recorteMaximo);
    expect(a.montoMovible(limpio(), "tesoreria", "obras")).toBe(0);
    expect(a.proyectarArea(limpio(), "concejo", -1).proyecto).toBeUndefined();
  });

  it("recortar trae más reclamos con el tiempo", () => {
    const reclamosTras = (nivel: number) => {
      let e: Estado = { ...limpio(), agenda: [], areas: { obras: nivel } };
      for (let i = 0; i < 12; i++) e = a.efectosDeAreas(e);
      return e.reclamos.length;
    };
    expect(reclamosTras(0)).toBe(0);
    expect(reclamosTras(-0.1)).toBeGreaterThan(3);
    expect(reclamosTras(-0.2)).toBeGreaterThan(reclamosTras(-0.1));
  });

  it("recortar Desarrollo Social baja la aprobación y Rentas, el cobro", () => {
    const e = a.efectosDeAreas({ ...limpio(), areas: { desarrollo: -0.1 } });
    expect(e.aprobacion).toBe(59);
    expect(ingresos({ ...limpio(), areas: { hacienda: -0.1 } })).toBeLessThan(ingresos(limpio()));
  });
});

describe("tasas", () => {
  const conRebaja = () => a.proyectarTasa(limpio(), "servicios", 1);

  it("rebajar no sale con 6 votos y sí con 7", () => {
    expect(reglaDe(presupuesto, limpio())).toBe("simple");
    const octubre = { ...conRebaja(), mes: 10 };
    expect(reglaDe(presupuesto, octubre)).toBe("absoluta");
    const seis = proponerOrdenanza(conVotos(octubre, 6), presupuesto, true);
    const siete = proponerOrdenanza(conVotos(octubre, 7), presupuesto, true);
    expect(seis.ok && seis.aprobada).toBe(false);
    expect(siete.ok && siete.aprobada).toBe(true);
  });

  it("lo aprobado rige desde enero y sin compensar empeora la caja", () => {
    const r = proponerOrdenanza(conVotos({ ...conRebaja(), mes: 10 }, 7), presupuesto, true);
    if (!r.ok) throw new Error(r.motivo);
    let e = r.estado;
    expect(a.pasosDe(e, "servicios")).toBe(0);
    while (e.mes <= 12) e = estadoDe(cerrarMes({ ...e, reclamos: [] }));
    expect(a.pasosDe(e, "servicios")).toBe(1);
    expect(ingresos(e)).toBeLessThan(ingresos({ ...e, rebajas: undefined }));
    expect(deserializar(serializar(e))).toEqual(e);
    // Con más actividad se recupera una parte.
    const despues = { ...e, mes: e.mes + config.rebajas.mesesHastaLaActividad };
    expect(a.efectoDeRebajas(despues).tasas).toBeLessThan(a.efectoDeRebajas(e).tasas);
  });

  it("recortando áreas la cuenta puede cerrar", () => {
    const base = limpio();
    const e: Estado = {
      ...base,
      rebajas: { servicios: { pasos: 1, desde: 1 } },
      areas: { emsu: -0.1, obras: -0.1 },
    };
    expect(ingresos(e) - gastosFijos(e)).toBeGreaterThan(ingresos(base) - gastosFijos(base));
  });

  it("congelar el módulo deja quietas las tasas", () => {
    const e = estadoDe(cambiarMtm(limpio()));
    expect(ingresos({ ...e, mes: 20 })).toBeLessThan(ingresos({ ...limpio(), mes: 20 }));
  });
});
