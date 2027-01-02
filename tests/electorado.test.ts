import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { abstencion, detalleDelElectorado, electoradoDe } from "../src/core/electorado";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes } from "../src/core/juego";
import * as m from "../src/core/municipio";
import { estimarReeleccion } from "../src/core/reeleccion";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const cerrar = (e: Estado, veces = 1): Estado => {
  for (let i = 0; i < veces; i++) e = estadoDe(cerrarMes(e));
  return e;
};
const fila = (e: Estado, nombre: string) => detalleDelElectorado(e).find((f) => f.nombre === nombre)!.puntos;

describe("tu electorado", () => {
  it("arranca en el valor inicial y se mueve de a poco al cerrar el mes", () => {
    const e = partida();
    expect(electoradoDe(e).valor).toBe(config.electorado.inicial);
    const despues = cerrar(e);
    expect(Math.abs(electoradoDe(despues).valor - config.electorado.inicial)).toBeLessThanOrEqual(
      config.electorado.pasoPorMes,
    );
  });

  it("suben las rebajas y el recorte; restan las subas y agrandar áreas", () => {
    const e = partida();
    expect(fila({ ...e, rebajas: { servicios: { pasos: 1, desde: 1 } } }, "Tasas")).toBeGreaterThan(0);
    expect(fila({ ...e, rebajas: { servicios: { pasos: -1, desde: 1 } } }, "Tasas")).toBeLessThan(0);
    expect(fila({ ...e, areas: { emsu: -0.1 } }, "Gasto y cargos")).toBeGreaterThan(0);
    expect(fila({ ...e, areas: { emsu: 0.1 } }, "Gasto y cargos")).toBeLessThan(0);
    const sinAsesor = estadoDe(m.remover(e, [m.removibles.find((c) => c.rango === "asesor")!.id]));
    expect(fila(sinAsesor, "Gasto y cargos")).toBeGreaterThan(0);
  });

  it("un préstamo resta, aun después de pagarlo", () => {
    const conPrestamo = cerrar({ ...partida(), cuotasDePrestamo: 10, cuotaDePrestamo: 207 });
    const sin = cerrar(partida());
    expect(fila(conPrestamo, "Cuentas")).toBeLessThan(fila(sin, "Cuentas"));
    expect(electoradoDe({ ...conPrestamo, cuotasDePrestamo: 0 }).conDeuda).toBe(1);
  });

  it("un año sin reformas resta, y una reforma lo corta", () => {
    const base = partida();
    const historia = electoradoDe(base);
    const quieta: Estado = { ...base, mes: 1 + config.electorado.reformas.mesesSinReforma, electorado: historia };
    expect(fila(quieta, "Reformas")).toBeLessThan(0);
    const asesor = m.removibles.find((c) => c.rango === "asesor")!;
    expect(fila(cerrar(estadoDe(m.remover(quieta, [asesor.id]))), "Reformas")).toBe(0);
  });

  it("con la misma aprobación, reformar saca más votos que gastar y endeudarse", () => {
    const base = { ...partida(), mes: 48 };
    const historia = { ...electoradoDe(base), reforma: 40 };
    const reformas: Estado = { ...base, electorado: { ...historia, valor: 85 } };
    const gasto: Estado = { ...base, electorado: { ...historia, valor: 25 } };
    const votos = (e: Estado) => estimarReeleccion(e).candidaturas[0].porcentaje;
    expect(abstencion(reformas)).toBe(0);
    expect(votos(reformas)).toBeGreaterThan(votos(gasto));
  });

  it("una partida guardada vieja abre con el valor inicial, sin penalidad de entrada", () => {
    const vieja = { ...partida(), mes: 30 };
    delete vieja.electorado;
    const abierta = deserializar(serializar(vieja))!;
    expect(electoradoDe(abierta).valor).toBe(config.electorado.inicial);
    expect(fila(abierta, "Reformas")).toBe(0);
  });

  it("se guarda igual que está", () => {
    const e = cerrar(partida(), 3);
    expect(deserializar(serializar(e))!.electorado).toEqual(e.electorado);
  });
});
