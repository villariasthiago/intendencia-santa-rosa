import { describe, expect, it } from "vitest";
import { prestamoDe } from "../src/core/caja";
import { config } from "../src/core/config";
import { cerrarMes, iniciarObra } from "../src/core/juego";
import { estadoDe, partida } from "./ayudas";

describe("mandato de 4 años", () => {
  it("una obra barrial se repite en otro barrio cuando termina la anterior", () => {
    let e = estadoDe(iniciarObra({ ...partida(), reclamos: [] }, "garita", "Sur"));
    expect(iniciarObra(e, "garita", "Norte").ok).toBe(false);
    e = estadoDe(cerrarMes(estadoDe(cerrarMes(e))));
    expect(iniciarObra(e, "garita", "Sur").ok).toBe(false);
    expect(iniciarObra(e, "garita", "Norte").ok).toBe(true);
  });

  it("el préstamo se pide a precios del mes", () => {
    expect(prestamoDe(1).monto).toBe(config.prestamo.monto);
    expect(prestamoDe(48).monto).toBeGreaterThan(config.prestamo.monto);
  });
});
