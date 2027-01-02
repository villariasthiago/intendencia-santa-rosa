/** C5: toda ordenanza tiene grupo y explicación, y el total del préstamo cierra. */
import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { comoViene, cuentaDelPrestamo, explicacionDe, GRUPOS, grupoDe, ORDENANZAS } from "../src/ui/ordenanzas";
import { partida } from "./ayudas";

describe("la lista del Concejo", () => {
  it("toda ordenanza tiene grupo, explicación y cómo viene", () => {
    const e = partida();
    for (const o of ORDENANZAS) {
      expect(GRUPOS).toContain(grupoDe(o));
      expect(explicacionDe(o).length).toBeGreaterThan(20);
      expect(comoViene(e, o).texto.length).toBeGreaterThan(0);
    }
    expect(new Set(ORDENANZAS.map(grupoDe)).size).toBe(GRUPOS.length);
  });

  it("el presupuesto se anuncia desde octubre", () => {
    expect(comoViene(partida(), ORDENANZAS[0]).texto).toBe("Desde octubre");
  });

  it("el total a devolver es la cuota por la cantidad de cuotas", () => {
    for (const mes of [1, 13, 40]) {
      const { cuota, cuotas, total } = cuentaDelPrestamo(mes);
      expect(cuotas).toBe(config.prestamo.cuotas);
      expect(total).toBe(cuota * cuotas);
    }
  });
});
