import { describe, expect, it } from "vitest";
import { cerrarMes, iniciarObra } from "../src/core/juego";
import { avanzarObras, cuotaDe } from "../src/core/obras";
import { estadoDe, partida } from "./ayudas";

describe("obras", () => {
  it("se pagan en cuotas y suman aprobación al inaugurarse", () => {
    let estado = estadoDe(iniciarObra(partida(), "garita"));
    expect(estado.obras[0]).toMatchObject({ cuota: 60, cuotasPagadas: 0, terminada: false });
    const uno = avanzarObras(estado.obras);
    expect(uno.aprobacion).toBe(0);
    const dos = avanzarObras(uno.obras);
    expect(dos.obras[0].terminada).toBe(true);
    expect(dos.aprobacion).toBe(2);
    expect(avanzarObras(dos.obras)).toMatchObject({ aprobacion: 0, sucesos: [] });
  });

  it("la cuota entra en las cuentas del mes", () => {
    const estado = estadoDe(cerrarMes(estadoDe(iniciarObra(partida(), "garita"))));
    expect(estado.resumen!.cuotas).toBe(cuotaDe("garita", 1));
  });

  it("no se repite, no se empieza sin caja y las grandes van al Concejo", () => {
    const estado = estadoDe(iniciarObra(partida(), "garita"));
    expect(iniciarObra(estado, "garita").ok).toBe(false);
    expect(iniciarObra(partida(), "nada").ok).toBe(false);
    expect(iniciarObra({ ...partida(), caja: -480 }, "garita").ok).toBe(false);
    expect(iniciarObra(partida(), "pavimento").ok).toBe(false);
  });
});
