import { describe, expect, it } from "vitest";
import {
  derrochona,
  jugar,
  mixta,
  mixtaConObras,
  noHacerNada,
  prudente,
  siempreBarata,
  siempreCara,
  type Estrategia,
} from "./ayudas";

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

/** Victorias y puntaje promedio; una derrota cuenta como 0. */
function rendimiento(estrategia: Estrategia) {
  let ganadas = 0;
  let suma = 0;
  for (let semilla = 1; semilla <= 1000; semilla++) {
    const fin = jugar(estrategia, semilla).fin!;
    if (fin.motivo === "mandato") {
      ganadas++;
      suma += fin.puntaje;
    }
  }
  return { ganadas, puntaje: suma / 1000 };
}

describe("parche contra solución de fondo (1000 partidas)", () => {
  const barata = rendimiento(siempreBarata);
  const cara = rendimiento(siempreCara);
  const combinada = rendimiento(mixta);

  it("ni siempre barata ni siempre cara ganan la mayoría", () => {
    expect(barata.ganadas).toBeLessThan(500);
    expect(cara.ganadas).toBeLessThan(500);
  });

  it("hacer obras barriales conviene", () => {
    const conObras = rendimiento(mixtaConObras);
    expect(conObras.ganadas).toBeGreaterThan(700);
    expect(conObras.puntaje).toBeGreaterThan(combinada.puntaje);
  });

  it("la mixta puntúa mejor que las dos", () => {
    expect(combinada.puntaje).toBeGreaterThan(barata.puntaje);
    expect(combinada.puntaje).toBeGreaterThan(cara.puntaje);
    expect(combinada.ganadas).toBeGreaterThan(700);
  });
});
