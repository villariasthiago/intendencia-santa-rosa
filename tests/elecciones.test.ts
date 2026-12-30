import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { bancasPorLista, repartirBancas } from "../src/core/elecciones";
import { deserializar, serializar } from "../src/core/guardado";
import { concejales, partidos } from "../src/core/tipos";
import datos from "../src/data/elecciones.json";
import { jugar, partida, prudente } from "./ayudas";

const listas = (...votos: number[]) => votos.map((v) => ({ nombre: String(v), votos: v }));

describe("reparto D'Hondt", () => {
  // Resultados reales de concejales de Santa Rosa (Tribunal Electoral, vía el Atlas).
  it.each([
    [2015, 88666, [28024, 16959, 5525, 5209, 1273, 986, 467], [6, 4, 1, 1, 0, 0, 0]],
    [2019, 90434, [32281, 16971, 5957, 2313, 1710, 1131], [7, 4, 1, 0, 0, 0]],
    [2023, 93718, [26864, 23645, 5919, 1544, 1425, 1154, 691], [6, 5, 1, 0, 0, 0, 0]],
  ])("reproduce %i", (_, padron, votos, esperado) => {
    expect(repartirBancas(listas(...votos), padron * 0.03, 12)).toEqual(esperado);
  });

  it("deja afuera a quien no llega al piso, y el empate lo gana la más votada", () => {
    expect(repartirBancas(listas(100, 29), 30, 3)).toEqual([3, 0]);
    expect(repartirBancas(listas(50, 100), 0, 2)).toEqual([0, 2]);
  });
});

describe("el Concejo del juego", () => {
  it("tiene las bancas que da el reparto", () => {
    const reparto = bancasPorLista();
    const esperadas = new Map<string, number>();
    datos.listas.forEach((lista, i) => {
      const integran = ("integran" in lista ? lista.integran : {}) as Record<string, number>;
      const suma = Object.values(integran).reduce((a, b) => a + b, 0);
      expect(suma, lista.nombre).toBe(reparto[i]);
      for (const [id, n] of Object.entries(integran)) esperadas.set(id, n);
    });
    for (const p of partidos) {
      expect(concejales.filter((c) => c.partido === p.id).length, p.id).toBe(esperadas.get(p.id));
    }
  });

  it("marca el escenario de LLA como ficticio", () => {
    expect(datos.listas.find((l) => l.nombre === "La Libertad Avanza")).toHaveProperty("ficticia", true);
  });

  it("preside alguien de la lista más votada", () => {
    expect(concejales[0].partido).toBe("pj");
  });
});

describe.each(partidos.map((p) => p.id))("gobernando por %s", (id) => {
  it("arranca con 6 votos afines", () => {
    const { lealtades } = partida(1, id);
    const { otro } = config.concejo.lealtadInicial;
    expect(Object.values(lealtades).filter((l) => l > otro)).toHaveLength(6);
  });

  it("jugando con prudencia llega al final la mayoría de las veces", () => {
    let llegadas = 0;
    for (let s = 1; s <= 200; s++) if (jugar(prudente, s, id).fin!.motivo === "mandato") llegadas++;
    expect(llegadas).toBeGreaterThan(140);
  });

  it("la partida guardada recuerda el partido", () => {
    expect(deserializar(serializar(partida(1, id)))!.partido).toBe(id);
  });
});
