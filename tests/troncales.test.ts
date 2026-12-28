import { describe, expect, it } from "vitest";
import { cerrarMes } from "../src/core/juego";
import { desglosar } from "../src/core/puntaje";
import { generarReclamos, plantillaDe } from "../src/core/reclamos";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

/** El pavimento está a una cuota de terminarse. */
const casiListo = (): Estado => ({
  ...partida(),
  reclamos: [{ id: 1, plantillaId: "baches", barrio: "Centro", gravedad: "grave" }],
  proximoReclamo: 3,
  pendientes: [
    { plantillaId: "tierra", barrio: "Sur", gravedad: "grave", vuelveMes: 2 },
    { plantillaId: "agua", barrio: "Sur", gravedad: "grave", vuelveMes: 9 },
  ],
  obras: [{ obraId: "pavimento", cuota: 1, cuotasPagadas: 9, terminada: false }],
});

describe("obras troncales", () => {
  it("al terminar resuelven sus reclamos y cancelan los parches de ese tipo", () => {
    const despues = estadoDe(cerrarMes(casiListo()));
    expect(despues.reclamos.map((r) => r.id)).not.toContain(1);
    expect(despues.pendientes.map((p) => p.plantillaId)).toEqual(["agua"]);
    expect(despues.reclamosResueltos).toBe(2);
  });

  it("sus reclamos no vuelven a aparecer", () => {
    let estado = estadoDe(cerrarMes(casiListo()));
    for (let i = 0; i < 40; i++) estado = generarReclamos(estado);
    const tipos = estado.reclamos.map((r) => plantillaDe(r).tipo);
    expect(tipos).not.toContain("baches");
    expect(tipos).not.toContain("calles de tierra");
  });

  it("cuentan como tres obras en el puntaje", () => {
    const base = { ...partida(), obras: [] };
    const obra = (obraId: string) => ({ obraId, cuota: 1, cuotasPagadas: 9, terminada: true });
    const chica = desglosar({ ...base, obras: [obra("garita")] }).obras;
    expect(desglosar({ ...base, obras: [obra("pavimento")] }).obras).toBeCloseTo(chica * 3);
  });
});
