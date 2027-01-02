import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { cerrarMes, resolverReclamo } from "../src/core/juego";
import { avanzarReclamos, costoDe, generarReclamos, plantillaDe } from "../src/core/reclamos";
import { plantillas, type Reclamo } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const reclamo: Reclamo = { id: 1, plantillaId: "baches", barrio: "Centro", gravedad: "nuevo" };
const conReclamo = () => ({ ...partida(), reclamos: [reclamo] });

describe("reclamos", () => {
  it("aparecen dentro del rango por mes, en sus barrios", () => {
    for (let semilla = 1; semilla <= 50; semilla++) {
      const { reclamos } = partida(semilla);
      expect(reclamos.length).toBeGreaterThanOrEqual(config.reclamos.minimoPorMes);
      expect(reclamos.length).toBeLessThanOrEqual(config.reclamos.maximoPorMes);
      for (const r of reclamos) expect(plantillaDe(r).lugares).toContain(r.barrio);
    }
  });

  it("la misma semilla da la misma partida", () => {
    expect(partida(7)).toEqual(partida(7));
    expect(partida(7).reclamos).not.toEqual(partida(8).reclamos);
  });

  it("no repite el mismo problema en el mismo barrio, ni el pedido de tierra de un barrio", () => {
    const tarjetas = plantillas
      .filter((p) => !p.porTemporal && !p.porCalendario)
      .flatMap((p) => p.lugares.map((barrio) => ({ tipo: p.tipo, barrio })));
    const deTierra = tarjetas.filter((t) => t.tipo === "calles de tierra");
    const repetidos = deTierra.length - new Set(deTierra.map((t) => t.barrio)).size;
    let estado = partida();
    for (let mes = 2; mes <= 240; mes++) estado = generarReclamos({ ...estado, mes });
    // Lo que queda en la agenda son los pedidos de tierra repetidos: no salen.
    expect(estado.agenda).toHaveLength(repetidos);
    expect(estado.reclamos).toHaveLength(tarjetas.length - repetidos);
    expect(new Set(estado.reclamos.map((r) => `${r.plantillaId}|${r.barrio}`)).size).toBe(estado.reclamos.length);
  });

  it("ignorado empeora hasta la protesta y ahí se queda", () => {
    const uno = avanzarReclamos([reclamo]);
    const dos = avanzarReclamos(uno.reclamos);
    const tres = avanzarReclamos(dos.reclamos);
    expect([uno, dos, tres].map((p) => p.reclamos[0].gravedad)).toEqual([
      "grave",
      "protesta",
      "protesta",
    ]);
    expect(uno.aprobacion).toBe(-config.reclamos.castigo.nuevo);
    expect(dos.sucesos[0].texto).toContain("Protesta");
  });

  it("cuesta más caro cuanto más grave", () => {
    const opcion = plantillaDe(reclamo).opciones[0];
    expect(costoDe(opcion, { ...reclamo, gravedad: "protesta" }, 1)).toBeGreaterThan(
      costoDe(opcion, reclamo, 1),
    );
  });

  it("sin plazo se resuelve en el acto", () => {
    const antes = conReclamo();
    const despues = estadoDe(resolverReclamo(antes, 1, "parche"));
    expect(despues.reclamos).toHaveLength(0);
    expect(despues.reclamosResueltos).toBe(0); // es un parche: ver vueltas.test.ts
    const reclamoInicial = antes.reclamos[0];
    const parche = plantillaDe(reclamoInicial).opciones.find((o) => o.id === "parche")!;
    expect(despues.caja).toBe(antes.caja - costoDe(parche, reclamoInicial, antes.mes));
    expect(despues.aprobacion).toBe(antes.aprobacion + 1);
    expect(antes.reclamos).toEqual([reclamo]);
  });

  it("con plazo mejora la aprobación recién al terminar y mientras tanto no empeora", () => {
    const decidido = estadoDe(resolverReclamo(conReclamo(), 1, "repavimentar"));
    expect(decidido.aprobacion).toBe(config.aprobacionInicial);
    const uno = avanzarReclamos(decidido.reclamos);
    expect(uno.reclamos[0].gravedad).toBe("nuevo");
    expect(uno.aprobacion).toBe(0);
    const dos = avanzarReclamos(uno.reclamos);
    expect(dos.reclamos).toHaveLength(0);
    expect(dos.aprobacion).toBe(5);
    expect(dos.resueltos).toBe(1);
  });

  it("rechaza lo que no corresponde", () => {
    const decidido = estadoDe(resolverReclamo(conReclamo(), 1, "repavimentar"));
    expect(resolverReclamo(decidido, 1, "parche").ok).toBe(false);
    expect(resolverReclamo(conReclamo(), 99, "parche").ok).toBe(false);
    expect(resolverReclamo(conReclamo(), 1, "nada").ok).toBe(false);
    expect(resolverReclamo({ ...conReclamo(), caja: -config.descubiertoMaximo }, 1, "parche")).toEqual({
      ok: false,
      motivo: "No alcanza la caja.",
    });
  });

  it("cada mes nuevo trae reclamos nuevos", () => {
    const antes = partida();
    const despues = estadoDe(cerrarMes(antes));
    expect(despues.mes).toBe(2);
    expect(despues.proximoReclamo).toBeGreaterThan(antes.proximoReclamo);
  });
});
