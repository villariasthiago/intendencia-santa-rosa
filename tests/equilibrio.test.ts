import { describe, expect, it } from "vitest";
import { derrochona, jugar, noHacerNada, prudente, type Estrategia } from "./ayudas";

const PARTIDAS = 200;

function finales(estrategia: Estrategia) {
  const cuenta = { mandato: 0, caja: 0, aprobacion: 0 };
  for (let semilla = 1; semilla <= PARTIDAS; semilla++) {
    cuenta[jugar(estrategia, semilla).fin!.motivo]++;
  }
  return cuenta;
}

describe("equilibrio del juego", () => {
  it("no hacer nada pierde casi siempre", () => {
    expect(finales(noHacerNada).aprobacion).toBeGreaterThan(PARTIDAS * 0.95);
  });

  it("jugar con prudencia llega al final la mayoría de las veces", () => {
    expect(finales(prudente).mandato).toBeGreaterThan(PARTIDAS * 0.7);
  });

  it("derrochar funde la caja seguido", () => {
    expect(finales(derrochona).caja).toBeGreaterThan(PARTIDAS * 0.5);
  });
});
