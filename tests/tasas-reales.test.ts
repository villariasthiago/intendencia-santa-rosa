import { describe, expect, it } from "vitest";
import * as a from "../src/core/areas";
import { detalleDeIngresos } from "../src/core/caja";
import { config } from "../src/core/config";
import { detalleDelElectorado } from "../src/core/electorado";
import { cerrarMes, patearReclamo, rechazarReclamo, resolverReclamo } from "../src/core/juego";
import { deserializar, serializar } from "../src/core/guardado";
import type { Estado, Reclamo } from "../src/core/tipos";
import { opcionesDe, salidasDe } from "../src/ui/decisiones";
import { estadoDe, partida } from "./ayudas";

const tasa = (id: string) => a.tasas.find((t) => t.id === id)!;
const limpio = (): Estado => ({ ...partida(), reclamos: [], agenda: [], pendientes: [] });
const en = (id: string, real: number) => {
  const t = tasa(id);
  const proyecto = a.fijarTasa(limpio(), id, real / t.real).proyecto!;
  return { ...limpio(), rebajas: { [id]: { pasos: proyecto.tasas[id], desde: 1 } } };
};

describe("tasas en su valor real", () => {
  it("se ven como en la Tarifaria", () => {
    expect(a.textoDeValor(tasa("seguridad"), 1)).toBe("0,75 %");
    expect(a.textoDeValor(tasa("oficina"), 1)).toBe("$14.700");
    expect(a.textoDeValor(tasa("agua"), 1)).toBe("3 módulos");
    expect(a.casoDe(tasa("seguridad"), 1)).toContain("$60.000 (0,6 %)");
  });

  it("sumar las que faltan no cambia lo que entra", () => {
    expect(detalleDeIngresos(limpio()).tasas).toBeCloseTo(config.ingresos.tasas, 6);
    expect(a.baseDe(tasa("seguridad")) + a.baseDe(tasa("combustibles"))).toBeCloseTo(368);
  });

  it("subir mucho no rinde", () => {
    const entra = (v: number) => detalleDeIngresos(en("seguridad", v)).tasas;
    expect(entra(1.5)).toBeGreaterThan(entra(0.75));
    expect(entra(10)).toBeLessThan(entra(0.75));
    expect(a.actividad({ ...en("seguridad", 10), mes: 30 })).toBeLessThan(0);
  });

  it("cada tasa tiene su tope", () => {
    const tope = (id: string) => a.valorCon(tasa(id), a.fijarTasa(limpio(), id, 99).proyecto!.tasas[id]);
    expect(tope("seguridad") * 0.75).toBeCloseTo(10, 2);
    expect(tope("combustibles") * 1.575).toBeCloseTo(10, 2);
    expect(tope("servicios")).toBeCloseTo(1.5);
    expect(tope("oficina")).toBeCloseTo(3);
  });
});

const estacion = (mas: Partial<Reclamo> = {}): Reclamo => ({
  id: 900,
  plantillaId: "estaciones",
  barrio: "Toda la ciudad",
  gravedad: "nuevo",
  ...mas,
});
const con = (mas?: Partial<Reclamo>): Estado => ({ ...limpio(), reclamos: [estacion(mas)] });
const suyo = (e: Estado) => e.reclamos.find((r) => r.plantillaId === "estaciones");
const avanzar = (e: Estado, hasta: number) => {
  while (e.mes < hasta) e = estadoDe(cerrarMes(e));
  return e;
};

describe("las estaciones de servicio", () => {
  it("no se rechaza ni se patea", () => {
    expect(rechazarReclamo(con(), 900).ok).toBe(false);
    expect(patearReclamo(con(), 900).ok).toBe(false);
    expect(salidasDe(con(), estacion())).toEqual([]);
  });

  it("bajar deja la tasa en el proyecto y se cierra cuando rige", () => {
    let e = estadoDe(resolverReclamo(con(), 900, "bajar"));
    expect(a.valorCon(tasa("combustibles"), e.proyecto!.tasas.combustibles) * 1.575).toBeCloseTo(1.2, 2);
    expect(deserializar(serializar(e))).toEqual(e);
    e = avanzar(e, 3);
    expect(suyo(e)).toBeDefined();
    const rigiendo = { ...e, rebajas: { combustibles: { pasos: 2, desde: e.mes } } };
    const despues = estadoDe(cerrarMes(rigiendo));
    expect(suyo(despues)).toBeUndefined();
    expect(despues.reclamosResueltos).toBe(e.reclamosResueltos + 1);
  });

  it("la mesa vuelve con un pedido, y no cumplirlo cuesta", () => {
    let e = estadoDe(resolverReclamo(con(), 900, "mesa"));
    e = avanzar(e, 5);
    const vuelto = suyo(e)!;
    expect(vuelto.pedido).toBe(true);
    expect(opcionesDe(e, vuelto).map((o) => o.id)).toEqual(["sostener", "aceptar"]);
    e = estadoDe(resolverReclamo(e, vuelto.id, "aceptar"));
    e = avanzar(e, 13);
    expect(suyo(e)!.gravedad).toBe("protesta");
    expect(suyo(e)!.arreglo).toBeUndefined();
    expect(e.resumen!.sucesos.some((s) => s.texto.startsWith("No cumpliste"))).toBe(true);
  });

  it("sostenerla la saca por un año y baja tu electorado", () => {
    const base = con();
    const e = estadoDe(resolverReclamo(base, 900, "sostener"));
    expect(suyo(e)).toBeUndefined();
    expect(e.aprobacion).toBe(base.aprobacion);
    expect(e.pendientes).toContainEqual(expect.objectContaining({ plantillaId: "estaciones", vuelveMes: 13 }));
    const tasasDe = (s: Estado) => detalleDelElectorado(s)[0].puntos;
    expect(tasasDe(e)).toBe(tasasDe(base) - config.estaciones.electorado);
    expect(tasasDe({ ...e, mes: 13 })).toBe(tasasDe(base));
  });
});
