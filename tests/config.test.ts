import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";

describe("config", () => {
  it("marca los valores como ficticios", () => {
    expect(config.ficticio).toBe(true);
  });

  it("define un mandato de 12 meses", () => {
    expect(config.mesesDeMandato).toBe(12);
  });

  it("define las condiciones de derrota", () => {
    expect(config.aprobacionMinima).toBe(20);
    expect(config.mesesConCajaNegativaParaPerder).toBe(2);
  });
});
