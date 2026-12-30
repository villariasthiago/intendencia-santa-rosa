import { describe, expect, it } from "vitest";
import * as a from "../src/core/areas";
import { detalleDeIngresos, ingresos } from "../src/core/caja";
import { reglaDe } from "../src/core/concejo";
import { config } from "../src/core/config";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, proponerOrdenanza } from "../src/core/juego";
import type { Estado } from "../src/core/tipos";
import { estadoDe, jugar, partida, prudente } from "./ayudas";

const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], aprobacion: 60 });
const presupuesto = { tipo: "presupuesto", suba: false } as const;
const conVotos = (e: Estado, cuantos: number): Estado => ({
  ...e,
  aprobacion: 50,
  lealtades: Object.fromEntries(e.concejo.map((c, i) => [c.id, i < cuantos ? 100 : 0])),
});
const tasa = (id: string) => a.tasas.find((t) => t.id === id)!;
/** El estado con las tasas ya puestas en esos valores desde el mes 1. */
const con = (valores: Record<string, number>, extra: Partial<Estado> = {}): Estado => ({
  ...limpio(),
  rebajas: Object.fromEntries(
    Object.entries(valores).map(([id, v]) => [id, { pasos: a.pasosPara(tasa(id), v), desde: 1 }]),
  ),
  ...extra,
});
const tarde = (e: Estado): Estado => ({ ...e, mes: 30 });

describe("tasas libres", () => {
  it("cualquier valor entre 0 y el tope cambia la recaudación en proporción", () => {
    const base = detalleDeIngresos(limpio()).tasas;
    for (const t of a.tasas) {
      for (const valor of [0, 0.37, 0.8, 1.2, config.tasas.topeDeSuba]) {
        const e = con({ [t.id]: valor });
        expect(a.valorDe(e, t)).toBeCloseTo(valor, 3);
        expect(detalleDeIngresos(e).tasas - base).toBeCloseTo(a.baseDe(t) * (valor - 1), 0);
      }
    }
    expect(a.valorDe(a.fijarTasa(limpio(), "agua", 9), tasa("agua"))).toBe(1);
    const pasado = a.fijarTasa(limpio(), "agua", 9).proyecto!.tasas.agua;
    expect(a.valorCon(tasa("agua"), pasado)).toBe(config.tasas.topeDeSuba);
  });

  it("sin tocarlas, la caja da lo mismo que antes", () => {
    const e = { ...limpio(), areas: { emsu: -0.1 } };
    for (const mes of [1, 20, 48]) {
      const sin = detalleDeIngresos({ ...e, mes });
      const factor = (1 + config.inflacionMensual) ** (mes - 1);
      expect(sin.tasas).toBeCloseTo(config.ingresos.tasas * factor, 6);
    }
  });

  it("bajar o subir pide 7 votos", () => {
    for (const valor of [0.5, 1.2]) {
      const e = { ...a.fijarTasa(limpio(), "agua", valor), mes: 10 };
      expect(reglaDe(presupuesto, e)).toBe("absoluta");
      const seis = proponerOrdenanza(conVotos(e, 6), presupuesto, true);
      const siete = proponerOrdenanza(conVotos(e, 7), presupuesto, true);
      expect(seis.ok && seis.aprobada).toBe(false);
      expect(siete.ok && siete.aprobada).toBe(true);
    }
  });

  it("subirlas baja la aprobación al votarlas y rige desde enero", () => {
    const e = conVotos({ ...a.fijarTasa(limpio(), "servicios", 1.2), mes: 10 }, 12);
    const r = proponerOrdenanza(e, presupuesto, true);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.estado.aprobacion).toBeLessThan(e.aprobacion);
    let s = r.estado;
    expect(a.valorDe(s, tasa("servicios"))).toBe(1);
    while (s.mes <= 12) s = estadoDe(cerrarMes({ ...s, reclamos: [] }));
    expect(a.valorDe(s, tasa("servicios"))).toBe(1.2);
    expect(s.resumen!.sucesos.some((x) => x.tipo === "economia")).toBe(true);
    expect(deserializar(serializar(s))).toEqual(s);
  });
});

describe("economía privada", () => {
  it("reacciona con demora y nunca recupera plata de una tasa en 0", () => {
    const e = con({ servicios: 0.5, seguridad: 0 });
    expect(a.actividad({ ...e, mes: 2 })).toBe(0);
    expect(a.actividad(tarde(e))).toBeGreaterThan(0);
    expect(a.recaudacionDe(tarde(e), tasa("seguridad"))).toBe(0);
    expect(a.recaudacionDe(tarde(e), tasa("construccion"))).toBeGreaterThan(a.baseDe(tasa("construccion")));
    expect(a.recaudacionDe(tarde(e), tasa("oficina"))).toBeCloseTo(a.baseDe(tasa("oficina")));
  });

  it("la misma baja rinde más con las cuentas en orden", () => {
    const orden = tarde(con({ servicios: 0.6 }));
    const deficit = { ...orden, caja: -100, mesesEnRojo: 1, cuotasDePrestamo: 3 };
    expect(a.actividad(orden)).toBeGreaterThan(a.actividad(deficit));
    expect(a.indices(orden).confianza).toBeGreaterThan(a.indices(deficit).confianza);
  });

  it("bajar tasas con ahorro equivalente deja mejor actividad que no tocar nada", () => {
    const e = tarde(con({ servicios: 0.9 }, { areas: { emsu: -0.1 } }));
    expect(a.actividad(e)).toBeGreaterThan(a.actividad(tarde(limpio())));
  });

  it("eliminar todas las tasas sin recortar nada pierde la partida", () => {
    const sinTasas = con(Object.fromEntries(a.tasas.map((t) => [t.id, 0]))).rebajas;
    for (let semilla = 1; semilla <= 20; semilla++) {
      const final = jugar((e) => prudente({ ...e, rebajas: sinTasas }), semilla);
      expect(final.fin!.motivo).toBe("caja");
    }
  });

  it("una partida con rebajas viejas se entiende igual", () => {
    const vieja: Estado = {
      ...limpio(),
      rebajas: { servicios: { pasos: 2, desde: 1 }, publicidad: { pasos: 1, desde: 1 } },
    };
    const cargada = deserializar(serializar(vieja))!;
    expect(a.valorDe(cargada, tasa("servicios"))).toBe(0.8);
    expect(a.valorDe(cargada, tasa("publicidad"))).toBe(0);
    expect(detalleDeIngresos(cargada).tasas).toBeCloseTo(config.ingresos.tasas - 2 * 140 - 1.7, 6);
  });
});

describe("trámites", () => {
  const listo = () => conVotos({ ...limpio(), mes: 3 }, 12);

  it("cuesta una vez, rinde con demora y no se vota dos veces", () => {
    const r = proponerOrdenanza(listo(), { tipo: "tramites" }, true);
    if (!r.ok) throw new Error(r.motivo);
    const e = r.estado;
    expect(e.caja).toBe(listo().caja - config.tramites.costo);
    expect(a.actividad(e)).toBe(0);
    expect(a.actividad(tarde(e))).toBeGreaterThan(0);
    expect(ingresos(tarde(e))).toBeGreaterThan(ingresos(tarde(limpio())));
    expect(proponerOrdenanza(e, { tipo: "tramites" }, true).ok).toBe(false);
    expect(deserializar(serializar(e))).toEqual(e);
  });
});
