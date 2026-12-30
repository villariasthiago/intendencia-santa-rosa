import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, iniciarObra, proponerOrdenanza, resolverReclamo } from "../src/core/juego";
import { puntaje } from "../src/core/puntaje";
import { estadoDe, jugar, partida, prudente } from "./ayudas";

const sinReclamos = () => ({ ...partida(), reclamos: [] });

describe("fin de la partida", () => {
  it("se pierde con la caja en rojo dos meses seguidos", () => {
    const uno = estadoDe(cerrarMes({ ...sinReclamos(), caja: -5000 }));
    expect(uno.fin).toBeUndefined();
    const dos = estadoDe(cerrarMes(uno));
    expect(dos.fin).toEqual({ motivo: "caja" });
  });

  it("un mes en positivo reinicia la cuenta", () => {
    const estado = estadoDe(cerrarMes({ ...sinReclamos(), mesesEnRojo: 1 }));
    expect(estado.mesesEnRojo).toBe(0);
    expect(estado.fin).toBeUndefined();
  });

  it("se pierde si la aprobación baja de 20, no con 20 justo", () => {
    const justo = config.aprobacionMinima + config.desgasteMensual;
    expect(estadoDe(cerrarMes({ ...sinReclamos(), aprobacion: justo })).fin).toBeUndefined();
    expect(estadoDe(cerrarMes({ ...sinReclamos(), aprobacion: justo - 1 })).fin).toEqual({
      motivo: "aprobacion",
    });
  });

  it("al cerrar el mes 48 hay puntaje y no se puede seguir", () => {
    const final = estadoDe(cerrarMes({ ...sinReclamos(), mes: config.mesesDeMandato, aprobacion: 70 }));
    expect(final.fin).toMatchObject({ motivo: "mandato" });
    expect(cerrarMes(final).ok).toBe(false);
    expect(iniciarObra(final, "garita", "Centro").ok).toBe(false);
    expect(resolverReclamo(final, 1, "parche").ok).toBe(false);
    expect(proponerOrdenanza(final, { tipo: "prestamo" }).ok).toBe(false);
  });

  it("la aprobación queda entre 0 y 100", () => {
    const estado = { ...sinReclamos(), aprobacion: 100 };
    const arriba = { ...partida(), aprobacion: 100 };
    arriba.reclamos = [{ id: 1, plantillaId: "baches", barrio: "Centro", gravedad: "nuevo" }];
    expect(estadoDe(resolverReclamo(arriba, 1, "parche")).aprobacion).toBe(100);
    expect(estadoDe(cerrarMes({ ...estado, aprobacion: 0 })).aprobacion).toBe(0);
  });

  it("el puntaje va de 0 a 100", () => {
    const nada = { ...sinReclamos(), aprobacion: 0, caja: -1 };
    expect(puntaje(nada)).toBe(0);
    const todo = {
      ...sinReclamos(),
      aprobacion: 100,
      caja: 99999,
      proximoReclamo: 11,
      reclamosResueltos: 10,
      obras: Array(config.puntaje.obrasDeReferencia).fill({ obraId: "garita", barrio: "Centro", cuota: 1, cuotasPagadas: 2, terminada: true }),
    };
    expect(puntaje(todo)).toBe(100);
  });
});

describe("guardado", () => {
  it("una partida guardada sigue igual que sin guardar", () => {
    const estado = prudente(partida(3));
    const leido = deserializar(serializar(estado))!;
    expect(leido).toEqual(estado);
    expect(cerrarMes(leido)).toEqual(cerrarMes(estado));
  });

  it("una partida terminada también se puede leer", () => {
    const final = jugar(prudente, 3);
    expect(deserializar(serializar(final))).toEqual(final);
  });

  it("descarta lo roto o de otra versión", () => {
    expect(deserializar("hola")).toBeUndefined();
    expect(deserializar("null")).toBeUndefined();
    expect(deserializar('{"version":99,"estado":{}}')).toBeUndefined();
    expect(deserializar('{"version":5,"estado":{}}')).toBeUndefined();
  });
});
