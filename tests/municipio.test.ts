import { describe, expect, it } from "vitest";
import { detalleDeGastos, gastosFijos } from "../src/core/caja";
import { config } from "../src/core/config";
import { reglaDe } from "../src/core/concejo";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, proponerOrdenanza } from "../src/core/juego";
import * as m from "../src/core/municipio";
import type { Estado } from "../src/core/tipos";
import { estadoDe, jugar, partida, prudente, type Estrategia } from "./ayudas";

const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], aprobacion: 60 });
const ids = m.removibles.map((c) => c.id);
const sinPersonal = (e: Estado) => detalleDeGastos(e).personal;
const conVotos = (e: Estado): Estado => ({
  ...e,
  lealtades: Object.fromEntries(e.concejo.map((c) => [c.id, 100])),
});

describe("cargos", () => {
  it("son 65 con el intendente, se pueden remover 58 y no los de control", () => {
    expect(m.cargos).toHaveLength(65 - 1);
    expect(m.removibles).toHaveLength(58);
    const fijos = m.cargos.filter((c) => !c.removible).map((c) => c.nombre);
    expect(fijos).toEqual(["Contador", "Subcontador", "Tesorero", "Subtesorero", "Juez de Faltas", "Secretario del Juzgado de Faltas"]);
    for (const c of m.cargos.filter((x) => !x.removible)) expect(m.remover(limpio(), [c.id]).ok).toBe(false);
    const e = estadoDe(m.remover(limpio(), ids));
    expect(e.municipio!.removidos).toHaveLength(58);
    expect(sinPersonal(e)).toBeLessThan(sinPersonal(limpio()));
    expect(e.aprobacion).toBe(60 + config.municipio.aprobacionMaxima);
    expect(deserializar(serializar(e))).toEqual(e);
  });

  it("el de carrera ahorra solo la diferencia y el aliado cuesta lealtad", () => {
    const carrera = m.removibles.find((c) => c.deCarrera)!;
    expect(m.ahorroDe(carrera)).toBeLessThan(m.sueldoDe(carrera));
    const e0 = limpio();
    const aliado = m.removibles.find((c) => m.aliadoDe(e0, c))!;
    const e = estadoDe(m.remover(e0, [aliado.id]));
    const concejal = e0.concejo.find((c) => c.partido === aliado.partido && e0.aliados.includes(c.id))!;
    expect(e.lealtades[concejal.id]).toBe(e0.lealtades[concejal.id] - config.municipio.lealtadPorCargoAliado);
  });

  it("cubrir de nuevo y volver a sacar no suma aprobación otra vez", () => {
    let e = estadoDe(m.remover(limpio(), ids.slice(0, 4)));
    const aprobacion = e.aprobacion;
    e = estadoDe(m.nombrar(e, ids[0]));
    e = estadoDe(m.remover(e, [ids[0]]));
    expect(e.aprobacion).toBe(aprobacion);
  });
});

describe("estructura y planta", () => {
  const saneamiento = "obras-saneamiento-urbano-agua-y-cloacas";
  const direccion = m.direccionDe(saneamiento)!;

  it("cerrar un área no ahorra los sueldos de los confirmados en el acto", () => {
    const e = estadoDe(m.cerrarDireccion(limpio(), saneamiento));
    const conCargos = m.removibles.filter((c) => c.direccion === saneamiento).reduce((n, c) => n + m.ahorroDe(c), 0);
    const ya = m.ahorros(e).personal - conCargos;
    expect(ya).toBeCloseTo(m.personalDe(direccion) * config.municipio.temporarios, 6);
    const despues = { ...e, mes: e.mes + config.municipio.mesesDeDisponibilidad };
    expect(m.ahorros(despues).personal - conCargos).toBeCloseTo(m.personalDe(direccion), 6);
    expect(m.indemnizaciones(despues)).toBeGreaterThan(0);
    expect(m.indemnizaciones(e)).toBe(0);
  });

  it("fusionar evita el área sin conducción", () => {
    const cargos = m.removibles.filter((c) => c.direccion === saneamiento).map((c) => c.id);
    const acefala = estadoDe(m.remover(limpio(), cargos));
    expect(m.desgasteDeEstructura(acefala, "obras")).toBeLessThan(0);
    const fusionada = estadoDe(m.fusionar(limpio(), saneamiento, "obras-vialidad"));
    expect(m.desgasteDeEstructura(fusionada, "obras")).toBe(0);
    expect(m.fusionar(limpio(), "hacienda-tesoreria-general", "hacienda-rentas").ok).toBe(false);
    expect(m.fusionar(limpio(), saneamiento, "gobierno-transito").ok).toBe(false);
  });

  it("los retiros cuestan antes de ahorrar", () => {
    const e = estadoDe(m.retirosVoluntarios(limpio()));
    expect(e.caja).toBe(limpio().caja - m.costoDeRetiros());
    expect(gastosFijos(e)).toBe(gastosFijos(limpio()));
    expect(gastosFijos({ ...e, mes: 2 })).toBeLessThan(gastosFijos({ ...limpio(), mes: 2 }));
  });

  it("concesionar va al Concejo y las secretarías, con ordenanza", () => {
    const servicio = { tipo: "concesionServicio", servicio: "emsu-residuos-e-higiene-emhsu" } as const;
    expect(reglaDe(servicio, limpio())).toBe("absoluta");
    const r = proponerOrdenanza(conVotos(limpio()), servicio, true);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.estado.municipio!.concesiones[servicio.servicio]).toBe(1);
    expect(m.ahorros({ ...r.estado, mes: 40 }).resto + m.ahorros({ ...r.estado, mes: 40 }).personal).toBeGreaterThan(0);
    const s = proponerOrdenanza(conVotos(limpio()), { tipo: "secretarias" }, true);
    if (!s.ok) throw new Error(s.motivo);
    expect(s.estado.municipio!.removidos).toHaveLength(1);
  });
});

const ordenado: Estrategia = (estado) => {
  let e = estado;
  if (e.mes === 1) {
    e = estadoDe(m.remover(e, m.removibles.filter((c) => c.rango === "subdirector" || c.rango === "asesor").map((c) => c.id)));
    e = estadoDe(m.congelarVacantes(e));
  }
  return prudente(e);
};

const vaciar: Estrategia = (estado) => {
  let e = estado;
  if (e.mes === 1) {
    e = estadoDe(m.remover(e, ids));
    for (const d of m.unidades.flatMap((u) => u.direcciones).filter(m.sePuedeCerrar)) {
      e = estadoDe(m.cerrarDireccion(e, d.id));
    }
    e = estadoDe(m.noRenovarTemporarios(e));
  }
  return prudente(e);
};

describe("equilibrio de la estructura", () => {
  const partidas = (estrategia: Estrategia) =>
    Array.from({ length: 200 }, (_, i) => jugar(estrategia, i + 1));

  it("achicar con orden mejora las cuentas", () => {
    let comun = limpio();
    let chico = ordenado(limpio());
    for (let i = 0; i < 12; i++) {
      comun = estadoDe(cerrarMes({ ...comun, reclamos: [] }));
      chico = estadoDe(cerrarMes({ ...chico, reclamos: [] }));
    }
    expect(chico.caja).toBeGreaterThan(comun.caja);
    const ganadas = partidas(ordenado).filter((e) => e.fin!.motivo === "mandato").length;
    expect(ganadas).toBeGreaterThan(100);
  });

  it("vaciar todo hunde los servicios y puede perder la partida", () => {
    const perdidas = (es: Estado[]) => es.filter((e) => e.fin!.motivo !== "mandato").length;
    const vacias = perdidas(partidas(vaciar));
    expect(vacias).toBeGreaterThan(perdidas(partidas(prudente)) + 40);
  });
});
