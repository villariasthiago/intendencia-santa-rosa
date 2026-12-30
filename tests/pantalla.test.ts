import { describe, expect, it } from "vitest";
import { plantillas, type Estado, type Reclamo } from "../src/core/tipos";
import { lineaDeMeses, siguienteSinDecidir } from "../src/ui/linea";
import { TEMAS, temaDe } from "../src/ui/temas";

/** Contraste de un color con el blanco (WCAG). */
function contraste(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

const reclamo = (id: number, arreglado = false): Reclamo => ({
  id,
  plantillaId: "x",
  barrio: "Centro",
  gravedad: "nuevo",
  ...(arreglado && { arreglo: { mesesRestantes: 1, aprobacion: 1 } }),
});

describe("color por tema", () => {
  it("cada tipo de reclamo tiene tema propio y se lee con blanco encima", () => {
    for (const p of plantillas) expect(TEMAS[p.tipo], p.tipo).toBeDefined();
    for (const [tipo, t] of Object.entries(TEMAS)) {
      expect(contraste(t.color), tipo).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("los temas fuera de calles, agua y verde no repiten color", () => {
    const fijos = ["#96490f", "#1b667c", "#40741f"];
    const otros = Object.values(TEMAS).map((t) => t.color).filter((c) => !fijos.includes(c));
    expect(new Set(otros).size).toBe(otros.length);
    expect(temaDe("calles de tierra").color).toBe("#96490f");
    expect(temaDe("cloacas").color).toBe("#1b667c");
  });
});

describe("línea de los 48 meses", () => {
  const estado = { mes: 11, obras: [{ obraId: "playon", cuota: 1, cuotasPagadas: 1, terminada: false }] };
  const linea = lineaDeMeses(estado as unknown as Estado);

  it("marca hoy, temporales, presupuesto y elección", () => {
    expect(linea).toHaveLength(48);
    expect(linea.filter((m) => m.hoy).map((m) => m.mes)).toEqual([11]);
    expect(linea[0].temporal).toBe(true);
    expect(linea[5].temporal).toBe(false);
    expect(linea.filter((m) => m.presupuesto).map((m) => m.mes)).toEqual([10, 11, 12, 22, 23, 24, 34, 35, 36]);
    expect(linea.filter((m) => m.eleccion).map((m) => m.mes)).toEqual([48]);
  });

  it("marca el mes en que termina cada obra en marcha", () => {
    // Playón: 3 cuotas y una pagada. Faltan dos cierres: el de este mes y el que viene.
    expect(linea.filter((m) => m.obras.length).map((m) => m.mes)).toEqual([12]);
  });
});

describe("siguiente reclamo sin decidir", () => {
  const antes = [reclamo(1), reclamo(2), reclamo(3)];

  it("pasa al que sigue y da la vuelta", () => {
    expect(siguienteSinDecidir(antes, [reclamo(2), reclamo(3)], 1)).toBe(2);
    expect(siguienteSinDecidir(antes, [reclamo(1), reclamo(2)], 3)).toBe(1);
    expect(siguienteSinDecidir(antes, [reclamo(1), reclamo(2, true), reclamo(3)], 2)).toBe(3);
  });

  it("si no quedan, no elige ninguno", () => {
    expect(siguienteSinDecidir(antes, [reclamo(1, true)], 1)).toBeUndefined();
  });
});
