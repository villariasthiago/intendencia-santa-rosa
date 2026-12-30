import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, iniciarObra } from "../src/core/juego";
import { avanzarObras, cuotaDe } from "../src/core/obras";
import { estadoDe, partida } from "./ayudas";

describe("obras", () => {
  it("se pagan en cuotas y suman aprobación al inaugurarse", () => {
    let estado = estadoDe(iniciarObra(partida(), "garita", "Centro"));
    expect(estado.obras[0]).toMatchObject({ cuota: cuotaDe("garita", 1), cuotasPagadas: 0, terminada: false });
    const uno = avanzarObras(estado.obras);
    expect(uno.aprobacion).toBe(0);
    const dos = avanzarObras(uno.obras);
    expect(dos.obras[0].terminada).toBe(true);
    expect(dos.aprobacion).toBe(2);
    expect(avanzarObras(dos.obras)).toMatchObject({ aprobacion: 0, sucesos: [] });
  });

  it("la cuota entra en las cuentas del mes", () => {
    const estado = estadoDe(cerrarMes(estadoDe(iniciarObra(partida(), "garita", "Centro"))));
    expect(estado.resumen!.cuotas).toBe(cuotaDe("garita", 1));
  });

  it("no se repite, no se empieza sin caja y las grandes van al Concejo", () => {
    const estado = estadoDe(iniciarObra(partida(), "garita", "Centro"));
    expect(iniciarObra(estado, "garita", "Centro").ok).toBe(false);
    expect(iniciarObra(partida(), "nada", "Centro").ok).toBe(false);
    expect(iniciarObra({ ...partida(), caja: -config.descubiertoMaximo }, "garita", "Centro").ok).toBe(false);
    expect(iniciarObra(partida(), "pavimento", "Centro").ok).toBe(false);
  });

  it("se hace en un barrio que exista, y se nombra al inaugurar", () => {
    expect(iniciarObra(partida(), "garita", "Narnia").ok).toBe(false);
    expect(iniciarObra(partida(), "garita", "").ok).toBe(false);
    const estado = estadoDe(iniciarObra(partida(), "garita", "Sur"));
    expect(estado.obras[0].barrio).toBe("Sur");
    const uno = estadoDe(cerrarMes(estado));
    const dos = estadoDe(cerrarMes(uno));
    expect(dos.resumen!.sucesos.map((s) => s.texto)).toContain(
      "Se inauguró: Refugios para el colectivo (Sur).",
    );
  });

  it("se guarda con su barrio y se descarta si el barrio no existe", () => {
    const estado = estadoDe(iniciarObra(partida(), "garita", "Sur"));
    expect(deserializar(serializar(estado))).toEqual(estado);
    const roto = { ...estado, obras: [{ ...estado.obras[0], barrio: "Narnia" }] };
    expect(deserializar(serializar(roto))).toBeUndefined();
  });
});
