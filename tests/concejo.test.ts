import { describe, expect, it } from "vitest";
import { DOS_TERCIOS, MAYORIA, revisarCompromisos, seAprueba, votar } from "../src/core/concejo";
import { config } from "../src/core/config";
import { iniciarObra, negociar, proponerOrdenanza } from "../src/core/juego";
import type { Estado, Ordenanza } from "../src/core/tipos";
import { estadoDe, gobiernoCon, partida } from "./ayudas";

const prestamo: Ordenanza = { tipo: "prestamo" };

/** Con 9 bancas propias, los primeros 9 no son del PJ y el primero preside. */
const base = () => partida(1, gobiernoCon(9));
const idDe = (i: number) => base().concejo[i].id;

/** Los primeros `aFavor` votan que sí seguro; el resto, que no. */
function conLealtades(aFavor: number): Estado {
  const estado = base();
  const lealtades = Object.fromEntries(estado.concejo.map((c, i) => [c.id, i < aFavor ? 100 : 0]));
  return { ...estado, lealtades };
}

function proponer(estado: Estado, ordenanza: Ordenanza) {
  const r = proponerOrdenanza(estado, ordenanza);
  if (!r.ok) throw new Error(r.motivo);
  return r;
}

describe("concejo", () => {
  it("son 12 bancas, con las mayorías de la ley", () => {
    expect(base().concejo).toHaveLength(12);
    expect([MAYORIA, DOS_TERCIOS]).toEqual([7, 8]);
  });

  it("el préstamo pide dos tercios y las obras grandes, mayoría absoluta", () => {
    const obra: Ordenanza = { tipo: "obra", obraId: "desague" };
    expect(votar(conLealtades(7), prestamo).aprobada).toBe(false);
    expect(votar(conLealtades(8), prestamo).aprobada).toBe(true);
    expect(votar(conLealtades(6), obra).aprobada).toBe(false);
    expect(votar(conLealtades(7), obra).aprobada).toBe(true);
  });

  it("el empate solo se desempata en mayoría simple, según quien preside", () => {
    const { concejo, preside } = base();
    const votos = (ids: number[]) =>
      concejo.map((c, i) => ({ concejalId: c.id, aFavor: ids.includes(i) }));
    const conPresidencia = votos([0, 1, 2, 3, 4, 5]);
    const sinPresidencia = votos([1, 2, 3, 4, 5, 6]);
    expect(seAprueba("simple", conPresidencia, preside)).toBe(true);
    expect(seAprueba("simple", sinPresidencia, preside)).toBe(false);
    expect(seAprueba("absoluta", conPresidencia, preside)).toBe(false);
  });

  it("un préstamo aprobado suma caja y cuotas", () => {
    const antes = conLealtades(11);
    const { estado, aprobada } = proponer(antes, prestamo);
    expect(aprobada).toBe(true);
    expect(estado.caja).toBe(antes.caja + config.prestamo.monto);
    expect(estado.cuotasDePrestamo).toBe(config.prestamo.cuotas);
    expect(proponerOrdenanza(estado, prestamo).ok).toBe(false);
  });

  it("una ordenanza rechazada no cambia las cuentas y no se vuelve a votar en el mes", () => {
    const { estado, aprobada } = proponer(conLealtades(0), prestamo);
    expect(aprobada).toBe(false);
    expect(estado.caja).toBe(config.cajaInicial);
    expect(proponerOrdenanza(estado, prestamo)).toEqual({
      ok: false,
      motivo: "Ya se votó este mes.",
    });
  });

  it("una obra grande aprobada se pone en marcha", () => {
    const { estado } = proponer(conLealtades(11), { tipo: "obra", obraId: "desague" });
    expect(estado.obras.map((o) => o.obraId)).toEqual(["desague"]);
    expect(proponerOrdenanza(partida(), { tipo: "obra", obraId: "garita" }).ok).toBe(false);
  });

  it("negociar asegura el voto que faltaba", () => {
    const antes = conLealtades(7);
    const conPromesa = estadoDe(negociar(antes, idDe(7), ["garita"], prestamo));
    const { aprobada, estado } = proponer(conPromesa, prestamo);
    expect(aprobada).toBe(true);
    expect(estado.compromisos[0].votado).toBe(true);
  });

  it("la promesa sirve solo para esa ordenanza", () => {
    const estado = estadoDe(negociar(conLealtades(6), idDe(7), ["garita"], prestamo));
    expect(votar(estado, { tipo: "obra", obraId: "desague" }).aprobada).toBe(false);
  });

  it("votar y después cumplir cierra el compromiso", () => {
    const prometido = estadoDe(negociar(conLealtades(7), idDe(7), ["garita"], prestamo));
    const votado = proponer(prometido, prestamo).estado;
    expect(estadoDe(iniciarObra(votado, "garita", "Centro")).compromisos).toHaveLength(0);
  });

  it("cumplir antes de votar mantiene el voto prometido", () => {
    const prometido = estadoDe(negociar(conLealtades(7), idDe(7), ["garita"], prestamo));
    const cumplido = estadoDe(iniciarObra(prometido, "garita", "Centro"));
    const { aprobada, estado } = proponer(cumplido, prestamo);
    expect(aprobada).toBe(true);
    expect(estado.compromisos).toHaveLength(0);
  });

  it("una promesa cumplida no vence ni cuesta lealtad", () => {
    const prometido = estadoDe(negociar(conLealtades(7), idDe(7), ["garita"], prestamo));
    const cumplido = estadoDe(iniciarObra(prometido, "garita", "Centro"));
    const despues = revisarCompromisos({ ...cumplido, mes: 12 });
    expect(despues.sucesos).toHaveLength(0);
    expect(despues.lealtades[idDe(7)]).toBe(cumplido.lealtades[idDe(7)]);
    expect(votar({ ...cumplido, mes: 12 }, prestamo).aprobada).toBe(true);
  });

  it("no cumplir a tiempo baja la lealtad", () => {
    const prometido = estadoDe(negociar(conLealtades(11), idDe(5), ["garita"], prestamo));
    expect(revisarCompromisos(prometido).compromisos).toHaveLength(1);
    const vencido = revisarCompromisos({ ...prometido, mes: prometido.compromisos[0].venceMes });
    expect(vencido.compromisos).toHaveLength(0);
    expect(vencido.lealtades[idDe(5)]).toBe(100 - config.concejo.castigoPorIncumplir);
    expect(vencido.sucesos[0].texto).toContain("No cumpliste");
  });

  it("rechaza promesas inválidas", () => {
    const estado = estadoDe(negociar(base(), idDe(5), ["garita"], prestamo));
    expect(negociar(estado, idDe(6), ["garita"], prestamo).ok).toBe(false);
    expect(negociar(estado, idDe(5), ["cordon"], prestamo).ok).toBe(false);
    expect(negociar(base(), "nadie", ["garita"], prestamo).ok).toBe(false);
    expect(negociar(base(), idDe(5), ["pavimento"], prestamo).ok).toBe(false);
  });

  it("el voto del PJ cuesta dos obras distintas", () => {
    const pj = idDe(9);
    expect(base().concejo[9].partido).toBe("pj");
    expect(negociar(base(), pj, ["garita"], prestamo).ok).toBe(false);
    expect(negociar(base(), pj, ["garita", "garita"], prestamo).ok).toBe(false);
    const estado = estadoDe(negociar(conLealtades(7), pj, ["garita", "cordon"], prestamo));
    expect(estado.compromisos).toHaveLength(2);
    expect(votar(estado, prestamo).aprobada).toBe(true);
  });

  /** Lista con 6 bancas: los otros 6 son del PJ y votan en contra. */
  const seisASeis = (): Estado => {
    const estado = partida(1, gobiernoCon(6));
    const lealtades = Object.fromEntries(
      estado.concejo.map((c) => [c.id, c.partido === "pj" ? 0 : 100]),
    );
    return { ...estado, mes: 10, lealtades };
  };
  const presupuesto: Ordenanza = { tipo: "presupuesto", suba: false };

  it("con 6 no hay quórum: el PJ falta y hay que compeler su asistencia", () => {
    const estado = seisASeis();
    expect(votar(estado, presupuesto).sinQuorum).toBe(true);
    expect(proponerOrdenanza(estado, presupuesto).ok).toBe(false);
    const compelido = proponerOrdenanza(estado, presupuesto, true);
    expect(compelido).toMatchObject({ ok: true, aprobada: true });
  });

  it("si la oposición gana, o con 7 sentados, hay quórum", () => {
    expect(votar(seisASeis(), prestamo).sinQuorum).toBe(false);
    expect(votar(conLealtades(7), presupuesto).sinQuorum).toBe(false);
  });

  it("al PRO la aprobación le pesa más", () => {
    const estado = base();
    const gemelos = estado.concejo.map((c, i) => ({ ...c, interes: "nada", partido: i === 0 ? ("pro" as const) : ("ucr" as const) }));
    const lealtades = Object.fromEntries(gemelos.map((c) => [c.id, 40]));
    const { votos } = votar({ ...estado, concejo: gemelos, lealtades, aprobacion: 60 }, prestamo);
    expect(votos[0].aFavor).toBe(true);
    expect(votos[1].aFavor).toBe(false);
  });
});
