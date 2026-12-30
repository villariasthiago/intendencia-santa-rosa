import { describe, expect, it } from "vitest";
import { dentroDelTopeDeDeuda, ingresos } from "../src/core/caja";
import { config } from "../src/core/config";
import { cerrarMes, impedimentoDeOrdenanza, proponerOrdenanza } from "../src/core/juego";
import { tocaPresupuesto } from "../src/core/presupuesto";
import { concejales, type Estado, type Ordenanza } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const sinSuba: Ordenanza = { tipo: "presupuesto", suba: false };
const conSuba: Ordenanza = { tipo: "presupuesto", suba: true };

const enElMes = (mes: number, lealtad = 100): Estado => ({
  ...partida(),
  mes,
  reclamos: [],
  lealtades: Object.fromEntries(concejales.map((c) => [c.id, lealtad])),
});

function aprobar(e: Estado, o: Ordenanza): Estado {
  const r = proponerOrdenanza(e, o);
  if (!r.ok || !r.aprobada) throw new Error("no salió");
  return r.estado;
}

describe("presupuesto anual", () => {
  it("se presenta de octubre a diciembre de los primeros tres años", () => {
    const toca = Array.from({ length: 48 }, (_, i) => i + 1).filter((m) => tocaPresupuesto(enElMes(m)));
    expect(toca).toEqual([10, 11, 12, 22, 23, 24, 34, 35, 36]);
    expect(proponerOrdenanza(enElMes(9), sinSuba).ok).toBe(false);
  });

  it("aprobado no se vuelve a tratar", () => {
    const e = aprobar(enElMes(10), sinSuba);
    expect(tocaPresupuesto(e)).toBe(false);
    expect(proponerOrdenanza(e, conSuba).ok).toBe(false);
  });

  it("rechazado, se puede volver a presentar recién al mes siguiente", () => {
    const r = proponerOrdenanza(enElMes(10, 0), sinSuba);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.aprobada).toBe(false);
    expect(proponerOrdenanza(r.estado, conSuba).ok).toBe(false);
    expect(proponerOrdenanza(estadoDe(cerrarMes(r.estado)), sinSuba).ok).toBe(true);
  });

  it("la suba cuesta aprobación al votarse y rige desde enero", () => {
    const antes = enElMes(12);
    const votado = aprobar(antes, conSuba);
    expect(votado.aprobacion).toBe(antes.aprobacion + config.tasas.aprobacion);
    expect(votado.subasDeTasas).toBe(0);
    const enero = estadoDe(cerrarMes(votado));
    expect(enero.subasDeTasas).toBe(1);
    expect(enero.presupuestoAprobado).toBeUndefined();
    expect(enero.prorrogado).toBe(false);
  });

  it("las subas tienen un máximo", () => {
    const tope = { ...enElMes(10), subasDeTasas: config.tasas.maximoDeSubas };
    expect(proponerOrdenanza(tope, conSuba).ok).toBe(false);
    expect(proponerOrdenanza(tope, sinSuba).ok).toBe(true);
  });

  it("sin aprobarlo se prorroga: tasas congeladas y sin obras grandes", () => {
    const enero = estadoDe(cerrarMes(enElMes(12)));
    expect(enero.prorrogado).toBe(true);
    expect(enero.resumen!.sucesos.some((s) => s.tipo === "prorroga")).toBe(true);
    expect(ingresos(enero)).toBeLessThan(ingresos({ ...enero, prorrogado: false }));
    expect(impedimentoDeOrdenanza(enero, { tipo: "obra", obraId: "desague" })).toContain("prorrogado");
  });

  it("aprobar el siguiente termina la prórroga", () => {
    const votado = aprobar({ ...enElMes(24), prorrogado: true }, sinSuba);
    expect(estadoDe(cerrarMes(votado)).prorrogado).toBe(false);
  });
});

describe("tope de deuda", () => {
  it("el servicio anual no pasa el 25% de los recursos", () => {
    expect(dentroDelTopeDeDeuda(250, 12, 1000)).toBe(true);
    expect(dentroDelTopeDeDeuda(251, 12, 1000)).toBe(false);
  });
});
