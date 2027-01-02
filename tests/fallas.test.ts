/** F1: las salidas tramposas ya no rinden. */
import { describe, expect, it } from "vitest";
import * as a from "../src/core/areas";
import { detalleDeGastos } from "../src/core/caja";
import { config } from "../src/core/config";
import { eventosDelMes, protegido } from "../src/core/eventos";
import { deserializar, serializar } from "../src/core/guardado";
import { ayudarDeNuevo, ayudarYReclamar, cerrarMes, derivarReclamo, resolverReclamo } from "../src/core/juego";
import * as m from "../src/core/municipio";
import { costoDe, plantillaDe, sortearCon } from "../src/core/reclamos";
import type { Estado, Mejora, Reclamo } from "../src/core/tipos";
import { plantillas } from "../src/core/tipos";
import { estadoDe, partida, prudente } from "./ayudas";

const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], agenda: [], caja: 9000, aprobacion: 60 });
const temporales = plantillas.find((p) => p.porTemporal)!;
const barrio = temporales.lugares[0];
const anegado: Reclamo = { id: 900, plantillaId: temporales.id, barrio, gravedad: "nuevo" };
const conMejora = (opcion: string, mes = 1): Estado => ({
  ...limpio(),
  mejoras: [{ plantillaId: temporales.id, barrio, opcion, mes }],
});

/** Un estado en el que este mes hay temporal. */
function conTemporal(e: Estado, semilla: number): Estado {
  return eventosDelMes({ ...e, azar: semilla });
}

describe("drenaje", () => {
  it("terminado queda anotado, y con control cuesta 10% más", () => {
    const e = { ...limpio(), reclamos: [anegado] };
    const drenaje = plantillaDe(anegado).opciones.find((o) => o.id === "drenaje")!;
    expect(costoDe(drenaje, anegado, 1, true)).toBe(Math.round(drenaje.costo * config.obrasMalas.recargoDelControl));
    let hecho = estadoDe(resolverReclamo(e, anegado.id, "drenaje", true));
    for (let i = 0; i < drenaje.meses; i++) hecho = estadoDe(cerrarMes({ ...hecho, caja: 9000, aprobacion: 60 }));
    expect(hecho.mejoras).toContainEqual(expect.objectContaining({ barrio, opcion: "drenaje-control" }));
  });

  it("bien hecho, el barrio no se inunda en 300 partidas", () => {
    let temporadas = 0;
    for (let semilla = 1; semilla <= 300; semilla++) {
      let e: Estado = { ...partida(semilla), ...{ mejoras: conMejora("drenaje-control").mejoras } };
      e = { ...e, reclamos: e.reclamos.filter((r) => r.barrio !== barrio || r.plantillaId !== temporales.id) };
      while (!e.fin) {
        e = estadoDe(cerrarMes(prudente({ ...e, caja: 9000, aprobacion: 60 })));
        expect(e.reclamos.some((r) => r.plantillaId === temporales.id && r.barrio === barrio)).toBe(false);
        temporadas += e.novedades.filter((s) => s.tipo === "temporal").length;
      }
    }
    expect(temporadas).toBeGreaterThan(300);
  });

  it("limpiar los desagües protege unos meses y bombear no protege", () => {
    const hasta = 1 + config.mesesQueProtegeLimpiar;
    expect(protegido({ ...conMejora("desagues"), mes: hasta }, barrio)).toBe(true);
    expect(protegido({ ...conMejora("desagues"), mes: hasta + 1 }, barrio)).toBe(false);
    expect(protegido(conMejora("bombear"), barrio)).toBe(false);
  });

  it("sin control, 1 de cada 10 falla en el primer temporal y rehacerlo cuesta la mitad", () => {
    let fallas = 0;
    let probados = 0;
    let rota: Reclamo | undefined;
    for (let semilla = 1; semilla <= 4000; semilla++) {
      const e = conTemporal({ ...conMejora("drenaje"), mes: 3 }, sortearCon(semilla).semilla());
      if (!e.novedades.some((s) => s.tipo === "temporal")) continue;
      probados++;
      const falla = e.reclamos.find((r) => r.malaObra);
      if (!falla) {
        expect(e.mejoras![0].probada).toBe(true);
        continue;
      }
      fallas++;
      rota = falla;
      expect(e.mejoras).toHaveLength(0);
      expect(e.novedades.some((s) => s.texto.startsWith("Obra mala"))).toBe(true);
    }
    expect(fallas / probados).toBeGreaterThan(0.06);
    expect(fallas / probados).toBeLessThan(0.14);
    const drenaje = plantillaDe(rota!).opciones.find((o) => o.id === "drenaje")!;
    expect(costoDe(drenaje, rota!, 1)).toBe(Math.round(drenaje.costo / 2));
  });

  it("un recorte no vuelve a traer un problema con solución de fondo", () => {
    const e = limpio();
    const area = a.areas.find((x) => x.tipos.includes("baches"))!;
    const todas: Mejora[] = plantillas
      .filter((p) => area.tipos.includes(p.tipo))
      .flatMap((p) => p.lugares.map((l) => ({ plantillaId: p.id, barrio: l, opcion: "x", mes: 1 })));
    expect(a.reclamoDeMas(e, area).reclamos).toHaveLength(1);
    expect(a.reclamoDeMas({ ...e, mejoras: todas }, area).reclamos).toHaveLength(0);
  });
});

describe("pedidos de asfalto", () => {
  it("ningún barrio repite, salen espaciados y no hay opción de asfaltar por tarjeta", () => {
    const deTierra = (r: Reclamo) => plantillaDe(r).tipo === "calles de tierra";
    for (let semilla = 1; semilla <= 100; semilla++) {
      let e = partida(semilla);
      const vistos = new Map<number, { barrio: string; mes: number }>();
      while (!e.fin) {
        for (const r of e.reclamos.filter((x) => deTierra(x) && !x.volvio)) {
          if (!vistos.has(r.id)) vistos.set(r.id, { barrio: r.barrio, mes: e.mes });
        }
        e = estadoDe(cerrarMes(prudente({ ...e, caja: 9000, aprobacion: 60 })));
      }
      const lista = [...vistos.values()];
      expect(new Set(lista.map((v) => v.barrio)).size).toBe(lista.length);
      for (let i = 1; i < lista.length; i++) {
        expect(lista[i].mes - lista[i - 1].mes).toBeGreaterThanOrEqual(config.mesesEntrePedidosDeTierra);
      }
    }
    for (const p of plantillas.filter((x) => x.tipo === "calles de tierra")) {
      expect(p.opciones.map((o) => o.id)).not.toContain("asfaltar");
    }
  });
});

describe("reclamar a la Provincia", () => {
  const p = plantillas.find((x) => x.id === "sin-agua")!;
  const sinAgua: Reclamo = { id: 900, plantillaId: p.id, barrio: p.lugares[0], gravedad: "nuevo" };
  const base = (): Estado => ({ ...limpio(), reclamos: [sinAgua] });
  const perdida = (e: Estado, meses: number) => {
    let suma = 0;
    for (let i = 0; i < meses; i++) {
      const antes = e.reclamos;
      e = estadoDe(cerrarMes({ ...e, caja: 9000, aprobacion: 60, reclamos: antes, agenda: [] }));
      suma += 60 - e.aprobacion;
    }
    return suma;
  };

  it("sin ayudar pierde más aprobación que haciendo las dos cosas", () => {
    const solo = estadoDe(resolverReclamo(base(), 900, "gestionar"));
    const dos = estadoDe(ayudarYReclamar(base(), 900, "gestionar"));
    expect(dos.caja).toBeLessThan(solo.caja);
    expect(perdida(solo, 5)).toBeGreaterThan(perdida(dos, 5));
  });

  it("derivando pasa lo mismo, y la ayuda se puede volver a poner", () => {
    const tarjeta = (id: string): Reclamo => {
      const q = plantillas.find((x) => x.id === id)!;
      return { id: 900, plantillaId: id, barrio: q.lugares[0], gravedad: "nuevo" };
    };
    const saneamiento = { ...base(), reclamos: [tarjeta("saneamiento")] };
    const derivado = estadoDe(derivarReclamo(saneamiento, 900));
    const conAyuda = estadoDe(ayudarYReclamar(saneamiento, 900, "derivar"));
    expect(perdida(derivado, 2)).toBeGreaterThan(perdida(conAyuda, 2));
    const e = { ...base(), reclamos: [tarjeta("colorado")] };
    const solo = estadoDe(resolverReclamo(e, 900, "reclamar"));
    const otra = estadoDe(ayudarDeNuevo(solo, 900));
    expect(otra.reclamos[0].ayuda).toBe(config.mesesDeAyudaReclamando);
    expect(ayudarDeNuevo(otra, 900).ok).toBe(false);
  });
});

describe("recorte y concesión", () => {
  it("nunca se ahorra más que el gasto de lo que queda en pie", () => {
    const emsu = a.areas.find((x) => x.id === "emsu")!;
    const direcciones = m.unidades.find((u) => u.id === "emsu")!.direcciones;
    for (let n = 0; n <= direcciones.length; n++) {
      const e: Estado = {
        ...limpio(),
        mes: 24,
        areas: { emsu: -0.2 },
        municipio: {
          ...m.municipioDe(limpio()),
          concesiones: Object.fromEntries(direcciones.slice(0, n).map((d) => [d.id, 1])),
        },
      };
      const enPie = a.montoEnPie(e, emsu);
      expect(enPie).toBeGreaterThan(-0.01);
      expect(-a.ajusteDeAreas(e.areas, e)).toBeCloseTo(enPie * 0.2, 6);
      expect(-detalleDeGastos(e).ajusteDeAreas).toBeLessThanOrEqual(-detalleDeGastos({ ...e, municipio: undefined }).ajusteDeAreas + 0.01);
    }
  });
});

describe("partidas guardadas", () => {
  it("una sin los campos nuevos se abre, y una con ellos se guarda entera", () => {
    const vieja = { ...partida() };
    delete vieja.mejoras;
    delete vieja.pedidosDeTierra;
    expect(deserializar(serializar(vieja))).toEqual(vieja);
    const nueva = conMejora("drenaje");
    expect(deserializar(serializar(nueva))).toEqual(nueva);
  });
});
