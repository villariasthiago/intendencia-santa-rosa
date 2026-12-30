import { describe, expect, it } from "vitest";
import {
  armadoInicial,
  asumir,
  bancasDe,
  concejoDe,
  elegir,
  enAlianza,
  estimar,
  impedimentoDeLista,
  nombrar,
  type Armado,
} from "../src/core/campania";
import { deserializar, serializar } from "../src/core/guardado";
import type { PartidoId } from "../src/core/tipos";
import datos from "../src/data/elecciones.json";
import { gobiernoCon, jugar, partida, prudente } from "./ayudas";

const lista = (orden: string) => orden.split(" ") as PartidoId[];
const sola: Armado = { aliados: [], lista: Array(12).fill("lla") };
const amplia: Armado = {
  aliados: ["ucr", "co", "pro"],
  lista: lista("co lla pro ucr lla pro ucr lla co lla ucr lla"),
};
const propio = (a: Armado) => estimar(a)[0].porcentaje;

function victorias(armado: Armado) {
  let n = 0;
  for (let s = 1; s <= 2000; s++) if (elegir(armado, s).gano) n++;
  return n / 2000;
}

describe("alianza y estimación", () => {
  it("arranca con UCR y CO, con una lista que se puede presentar", () => {
    expect(armadoInicial().aliados).toEqual(["ucr", "co"]);
    expect(impedimentoDeLista(armadoInicial())).toBeUndefined();
    expect(estimar(armadoInicial()).map((c) => c.id)).toEqual(["alianza", "pj", "pro"]);
  });

  it("el PRO entra con el vice o con 2 de los primeros 6 lugares", () => {
    const poco = { ...amplia, lista: lista("co lla pro ucr lla lla pro lla co lla ucr lla") };
    expect(enAlianza(poco)).not.toContain("pro");
    expect(impedimentoDeLista(poco)).toContain("PRO");
    expect(enAlianza(amplia)).toContain("pro");
    const conVice = { ...poco, lista: lista("pro lla co ucr lla lla lla lla co lla ucr lla") };
    expect(enAlianza(conVice)).toContain("pro");
    expect(impedimentoDeLista(amplia)).toBeUndefined();
  });

  it("no admite lugares para quien no está en la alianza", () => {
    expect(impedimentoDeLista({ ...sola, lista: armadoInicial().lista })).toBeDefined();
  });

  it("la alianza amplia bien armada ronda el 45%", () => {
    expect(propio(amplia)).toBeGreaterThan(44);
    expect(propio(amplia)).toBeLessThan(48);
  });

  it("un aliado sin lugares con chance aporta menos", () => {
    const relegada = {
      aliados: ["ucr" as const],
      lista: lista("lla lla lla lla lla lla ucr ucr ucr lla lla lla"),
    };
    const arriba = { ...relegada, lista: lista("ucr lla lla lla lla lla lla ucr ucr lla lla lla") };
    expect(propio(relegada)).toBeLessThan(propio(arriba));
  });

  it("CO junto a la UCR suma menos que por separado", () => {
    const con = (aliados: PartidoId[]) => propio({ aliados, lista: lista("co ucr " + "lla ".repeat(9) + "lla") });
    const base = propio(sola);
    expect(con(["ucr", "co"]) - base).toBeLessThan(con(["ucr"]) - base + (con(["co"]) - base));
  });
});

describe("elección", () => {
  it("la misma semilla da el mismo resultado, dentro del margen", () => {
    const r = elegir(amplia, 5);
    expect(elegir(amplia, 5)).toEqual(r);
    const esperado = estimar(amplia);
    r.candidaturas.forEach((c, i) => {
      expect(Math.abs(c.porcentaje - esperado[i].porcentaje)).toBeLessThanOrEqual(datos.margen);
    });
  });

  it("sin aliados se gana menos, y ninguna lista garantiza ganar", () => {
    expect(victorias(sola)).toBeLessThan(victorias(armadoInicial()));
    expect(victorias(armadoInicial())).toBeLessThan(victorias(amplia));
    expect(victorias(amplia)).toBeLessThan(0.95);
  });

  it("siempre se ocupan las 12 bancas y el vice es el número 1", () => {
    for (const armado of [sola, armadoInicial(), amplia]) {
      for (let s = 1; s <= 200; s++) {
        const r = elegir(armado, s);
        const concejo = concejoDe(armado, r.candidaturas);
        expect(concejo.concejales).toHaveLength(12);
        if (!r.gano) continue;
        expect(concejo.concejales[0]).toEqual(nombrar(armado.lista)[0]);
        expect(concejo.propios + concejo.afuera.length).toBe(12);
      }
    }
    expect(bancasDe(estimar(sola)).reduce((a, b) => a + b)).toBe(12);
  });

  it("la lista alterna mujer y varón", () => {
    nombrar(amplia.lista).forEach((c, i) => expect(c.id).toContain(i % 2 ? "varones" : "mujeres"));
  });
});

describe("asumir", () => {
  const concejo = concejoDe(amplia, [
    { id: "alianza", bancas: 7 },
    { id: "pj", bancas: 5 },
  ]);

  it("preside quien se elija de la lista ganadora", () => {
    const [, , pro] = concejo.concejales;
    expect(asumir(amplia, concejo, pro.id).preside).toBe(pro.id);
    expect(asumir(amplia, concejo, concejo.concejales[11].id).preside).toBe(concejo.concejales[0].id);
  });

  it("el vice y la presidencia suben la lealtad de su partido", () => {
    const pro = concejo.concejales[2];
    const con = asumir(amplia, concejo, pro.id).lealtades;
    const sin = asumir(amplia, concejo).lealtades;
    expect(con[pro.id] - sin[pro.id]).toBe(datos.lealtadPorPresidencia);
    // CO sigue con un lugar arriba, pero ya no es el vice.
    const otroVice = { ...amplia, lista: ["lla" as const, "co" as const, ...amplia.lista.slice(2)] };
    expect(sin[concejo.concejales[0].id] - asumir(otroVice, concejo).lealtades[concejo.concejales[0].id]).toBe(datos.lealtadPorVice);
  });
});

describe.each([7, 6])("gobernando con %i bancas propias", (n) => {
  it("jugando con prudencia llega al final la mayoría de las veces", () => {
    let llegadas = 0;
    for (let s = 1; s <= 200; s++) {
      if (jugar(prudente, s, gobiernoCon(n)).fin!.motivo === "mandato") llegadas++;
    }
    expect(llegadas).toBeGreaterThan(140);
  });

  it("la partida guardada conserva el Concejo", () => {
    const estado = partida(1, gobiernoCon(n));
    expect(deserializar(serializar(estado))).toEqual(estado);
  });
});
