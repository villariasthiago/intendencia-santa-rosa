import { describe, expect, it } from "vitest";
import { proyectarArea, proyectarTasa } from "../src/core/areas";
import { deserializar, serializar } from "../src/core/guardado";
import { proponerOrdenanza } from "../src/core/juego";
import * as m from "../src/core/municipio";
import { antesYDespues, estimarReeleccion, reelegir } from "../src/core/reeleccion";
import { deuda } from "../src/core/puntaje";
import type { Estado } from "../src/core/tipos";
import { derrochona, estadoDe, jugar, partida, prudente, type Estrategia } from "./ayudas";

/** Ordena la planta, baja tasas con ahorro equivalente y no se endeuda. */
const liberal: Estrategia = (estado) => {
  let e = estado;
  if (e.mes === 1) {
    const sobran = m.removibles.filter((c) => c.rango === "subdirector" || c.rango === "asesor");
    e = estadoDe(m.remover(e, sobran.map((c) => c.id)));
    e = estadoDe(m.congelarVacantes(e));
  }
  if (e.mes === 10) {
    let proyecto = proyectarArea(e, "emsu", -1);
    proyecto = proyectarTasa(proyecto, "servicios", 1);
    proyecto = proyectarTasa(proyecto, "publicidad", 1);
    const r = proponerOrdenanza(proyecto, { tipo: "presupuesto", suba: false }, true);
    if (r.ok) e = r.estado;
  }
  return prudente(e);
};

/** Gasta todo lo que puede y pide cada préstamo que le aprueban. */
const gastoYDeuda: Estrategia = (estado) => {
  const r = proponerOrdenanza(estado, { tipo: "prestamo" }, true);
  return derrochona(r.ok ? r.estado : estado);
};

function resumen(estrategia: Estrategia) {
  let ganadas = 0;
  let cuentas = 0;
  for (let semilla = 1; semilla <= 300; semilla++) {
    const e = jugar(estrategia, semilla);
    if (e.fin!.motivo === "mandato" && e.fin!.reeleccion!.gano) ganadas++;
    cuentas += e.caja - deuda(e);
  }
  return { ganadas, cuentas: cuentas / 300 };
}

describe("reelección", () => {
  it("la estrategia liberal gana más seguido y deja mejores cuentas que la de gasto y deuda", () => {
    const l = resumen(liberal);
    const g = resumen(gastoYDeuda);
    expect(l.ganadas).toBeGreaterThan(g.ganadas + 100);
    expect(l.cuentas).toBeGreaterThan(g.cuentas);
  });

  const fin = (): Estado => ({ ...partida(), mes: 48, reclamos: [], pendientes: [] });

  it("se puede perder aun terminando el mandato", () => {
    const mal: Estado = {
      ...fin(),
      aprobacion: 22,
      caja: -500,
      cuotasDePrestamo: 8,
      cuotaDePrestamo: 260,
      proximoReclamo: 100,
    };
    for (let azar = 1; azar <= 50; azar++) expect(reelegir({ ...mal, azar }).gano).toBe(false);
  });

  it("pesan la gestión y el trato a los aliados", () => {
    const votos = (e: Estado) => estimarReeleccion(e).candidaturas[0].porcentaje;
    const e = fin();
    expect(votos({ ...e, aprobacion: 90 })).toBeGreaterThan(votos(e));
    const destratados = { ...e, lealtades: Object.fromEntries(e.concejo.map((c) => [c.id, 10])) };
    expect(votos(destratados)).toBeLessThan(votos(e));
    expect(votos({ ...e, aliados: [] })).toBeLessThan(votos(destratados));
    expect(estimarReeleccion({ ...e, aliados: [] }).candidaturas.length).toBe(5);
  });

  it("muestra cómo lo recibiste y cómo lo dejás, y se guarda", () => {
    const e = jugar(liberal, 3);
    const c = antesYDespues(e);
    expect(c.cargos[1]).toBeLessThan(c.cargos[0]);
    expect(c.tasas[1]).toBeLessThan(c.tasas[0]);
    expect(deserializar(serializar(e))).toEqual(e);
  });
});
