import { describe, expect, it } from "vitest";
import { cerrarMes, resolverReclamo } from "../src/core/juego";
import { puntaje } from "../src/core/puntaje";
import { plantillas, type Estado, type Gravedad } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const conBache = (gravedad: Gravedad = "nuevo"): Estado => ({
  ...partida(),
  reclamos: [{ id: 1, plantillaId: "baches", barrio: "Centro", gravedad }],
});
const elBache = (e: Estado) =>
  e.reclamos.find((r) => r.plantillaId === "baches" && r.barrio === "Centro");
const plazo = plantillas.find((p) => p.id === "baches")!.opciones[0].vuelveEn!;

function pasar(estado: Estado, meses: number) {
  for (let i = 0; i < meses; i++) estado = estadoDe(cerrarMes(estado));
  return estado;
}

describe("arreglos temporales", () => {
  it("el parche hace volver el reclamo al mismo barrio, más grave", () => {
    const parchado = estadoDe(resolverReclamo(conBache(), 1, "parche"));
    expect([2, 3]).toContain(plazo);
    expect(elBache(pasar(parchado, plazo - 1))).toBeUndefined();
    expect(elBache(pasar(parchado, plazo))).toMatchObject({ gravedad: "grave", volvio: true });
  });

  it("parchar de nuevo lo trae todavía peor", () => {
    const parchado = estadoDe(resolverReclamo(conBache("grave"), 1, "parche"));
    expect(elBache(pasar(parchado, plazo))!.gravedad).toBe("protesta");
  });

  it("la solución de fondo no vuelve", () => {
    let estado = estadoDe(resolverReclamo(conBache(), 1, "repavimentar"));
    estado = pasar(estado, 2);
    expect(estado.pendientes).toHaveLength(0);
    expect(estado.reclamosResueltos).toBe(1);
  });

  it("el parche no cuenta como resuelto y la vuelta no cuenta como reclamo nuevo", () => {
    const parchado = estadoDe(resolverReclamo(conBache(), 1, "parche"));
    expect(parchado.reclamosResueltos).toBe(0);
    const despues = pasar(parchado, plazo);
    expect(despues.vueltas).toBe(1);
    const resuelto = { ...despues, reclamosResueltos: despues.proximoReclamo - 1 - despues.vueltas };
    const todoResuelto = puntaje(resuelto) - puntaje({ ...resuelto, reclamosResueltos: 0 });
    expect(todoResuelto).toBe(20);
  });
});
