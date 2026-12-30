import { describe, expect, it } from "vitest";
import { obrasPorVoto, votar } from "../src/core/concejo";
import { config } from "../src/core/config";
import { cerrarMes, iniciarObra, negociar } from "../src/core/juego";
import { deserializar, serializar } from "../src/core/guardado";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const inicio = (): Estado => ({ ...partida(), reclamos: [], aprobacion: 60 });
const aliado = (e: Estado, partido: string) =>
  e.concejo.find((c) => c.partido === partido && e.aliados.includes(c.id))!;
const conLealtad = (e: Estado, id: string, n: number): Estado => ({
  ...e,
  lealtades: { ...e.lealtades, [id]: n },
});
const { seVa, lealtadPorCumplir, desgasteMensual } = config.aliados;

describe("aliados", () => {
  it("son los de otros partidos que entraron en la alianza", () => {
    const e = inicio();
    expect(new Set(e.concejo.filter((c) => e.aliados.includes(c.id)).map((c) => c.partido))).toEqual(
      new Set(["ucr", "co"]),
    );
  });

  it("se desgastan cada mes, y los propios no", () => {
    const e = inicio();
    const despues = estadoDe(cerrarMes(e));
    const ucr = aliado(e, "ucr").id;
    const lla = e.concejo.find((c) => c.partido === "lla")!.id;
    expect(despues.lealtades[ucr]).toBe(e.lealtades[ucr] - desgasteMensual);
    expect(despues.lealtades[lla]).toBe(e.lealtades[lla]);
  });

  it("el que baja del mínimo se pasa a la oposición: su voto cuesta más", () => {
    const e = inicio();
    const ucr = aliado(e, "ucr");
    const despues = estadoDe(cerrarMes(conLealtad(e, ucr.id, seVa)));
    expect(despues.pasados).toEqual([ucr.id]);
    expect(despues.aliados).not.toContain(ucr.id);
    expect(despues.resumen!.sucesos.some((s) => s.tipo === "seFue")).toBe(true);
    expect(obrasPorVoto(ucr, despues)).toBe(config.concejo.obrasPorVotoDelPj);
    expect(deserializar(serializar(despues))).toEqual(despues);
  });

  it("cumplirle una obra lo retiene", () => {
    const e = inicio();
    const ucr = aliado(e, "ucr").id;
    const prometido = estadoDe(negociar(conLealtad(e, ucr, 35), ucr, ["garita"]));
    expect(votar(prometido, { tipo: "prestamo" }).votos.length).toBe(12);
    const cumplido = estadoDe(iniciarObra(prometido, "garita", "Centro"));
    expect(cumplido.lealtades[ucr]).toBe(35 + lealtadPorCumplir);
    expect(cumplido.compromisos).toHaveLength(0);
  });

  it("sin ordenanza solo se acuerda con un aliado", () => {
    const e = inicio();
    const pj = e.concejo.find((c) => c.partido === "pj")!.id;
    expect(negociar(e, pj, ["garita", "cordon"]).ok).toBe(false);
  });
});
