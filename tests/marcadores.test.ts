import { describe, expect, it } from "vitest";
import { iniciarObra, resolverReclamo } from "../src/core/juego";
import { marcadoresDe } from "../src/ui/marcadores";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const conBache = (): Estado => ({
  ...partida(),
  reclamos: [{ id: 1, plantillaId: "baches", barrio: "Centro", gravedad: "protesta" }],
});

describe("marcadores del mapa", () => {
  it("hay uno por reclamo activo, con clave única", () => {
    const estado = partida(5);
    const claves = marcadoresDe(estado).map((m) => m.clave);
    expect(claves).toHaveLength(estado.reclamos.length);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it("indica gravedad y arreglo, y desaparece al resolverse", () => {
    const [marcador] = marcadoresDe(conBache());
    expect(marcador).toMatchObject({ barrio: "Centro", clase: "reclamo-protesta" });
    expect(marcador.texto).toContain("protesta");
    const enArreglo = estadoDe(resolverReclamo(conBache(), 1, "repavimentar"));
    expect(marcadoresDe(enArreglo)[0].clase).toContain("en-arreglo");
    expect(marcadoresDe(estadoDe(resolverReclamo(conBache(), 1, "parche")))).toHaveLength(0);
  });

  it("el reclamo que vuelve cae en el mismo lugar", () => {
    const otro = { ...conBache() };
    otro.reclamos = [{ ...otro.reclamos[0], id: 9, volvio: true }];
    expect(marcadoresDe(otro)[0].semilla).toBe(marcadoresDe(conBache())[0].semilla);
  });

  it("las obras barriales se marcan en marcha y terminadas", () => {
    const estado = estadoDe(iniciarObra({ ...partida(), reclamos: [] }, "garita", "Sur"));
    expect(marcadoresDe(estado)).toMatchObject([{ barrio: "Sur", clase: "obra-en-marcha" }]);
    const lista = { ...estado, obras: [{ ...estado.obras[0], terminada: true }] };
    expect(marcadoresDe(lista)[0].clase).toBe("obra-terminada");
  });
});
