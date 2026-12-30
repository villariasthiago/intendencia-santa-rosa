/**
 * Campaña 2027: alianza, lista, estimación y elección. El jugador es LLA y el rival, el PJ.
 * Todos los números de votos son ficticios (src/data/elecciones.json).
 */
import candidatos from "../data/candidatos.json";
import datos from "../data/elecciones.json";
import { azar } from "./azar";
import { config } from "./config";
import { repartirBancas } from "./elecciones";
import type { Concejal, Gobierno, PartidoId } from "./tipos";

export const PROPIO: PartidoId = "lla";
export const RIVAL: PartidoId = "pj";
export const ALIADOS: PartidoId[] = ["ucr", "pro", "co"];

export interface Armado {
  /** Partidos invitados a la alianza, sin contar LLA. */
  aliados: PartidoId[];
  /** Partido de cada lugar de la lista. El primero es el candidato a viceintendente. */
  lista: PartidoId[];
}

/** El frente firmado el 27/11/2026: el PRO todavía no está. */
export const armadoInicial = (): Armado => ({
  aliados: ["ucr", "co"],
  lista: ["ucr", "lla", "co", "lla", "lla", "lla", "ucr", "lla", "co", "lla", "ucr", "lla"],
});

const lugares = (lista: PartidoId[], partido: PartidoId, hasta = lista.length) =>
  lista.slice(0, hasta).filter((p) => p === partido).length;

/** Lugares con chance de entrar que tiene un partido. */
export const lugaresDe = ({ lista }: Armado, partido: PartidoId) =>
  lugares(lista, partido, datos.lugaresConChance);

/** El PRO no firmó: entra si se le da un lugar con chance. */
export const proAcepta = (armado: Armado) => lugaresDe(armado, "pro") >= datos.lugaresQuePide;

/** Qué parte de lo que pide tiene cada aliado, de 0 a 1. */
const conforme = (armado: Armado, partido: PartidoId) =>
  Math.min(1, lugaresDe(armado, partido) / datos.lugaresQuePide);

/** Cuánto de sus votos aporta: sin lugares arrastra menos, y con el vice, más. */
export const aporteDe = (armado: Armado, partido: PartidoId) => {
  const base =
    datos.rendimientoSinLugares + (1 - datos.rendimientoSinLugares) * conforme(armado, partido);
  return armado.lista[0] === partido ? base * datos.aporteExtraDelVice : base;
};

/** Los que de verdad van con LLA. */
export const enAlianza = (armado: Armado) =>
  armado.aliados.filter((p) => p !== "pro" || proAcepta(armado));

/** Motivo por el que la lista no se puede presentar, si lo hay. */
export function impedimentoDeLista(armado: Armado): string | undefined {
  if (armado.aliados.includes("pro") && !proAcepta(armado)) {
    return `El PRO todavía no acepta: dale al menos un lugar entre los primeros ${datos.lugaresConChance}, o dejalo afuera.`;
  }
  const van = [PROPIO, ...enAlianza(armado)];
  if (armado.lista.length !== config.bancas || !armado.lista.every((p) => van.includes(p))) {
    return "Hay lugares de la lista para partidos que no están en la alianza.";
  }
}

export interface Candidatura {
  id: "alianza" | PartidoId;
  porcentaje: number;
}

/** Porcentajes esperados. Lo que falta para 100 va a otras listas y votos que se pierden. */
export function estimar(armado: Armado): Candidatura[] {
  const caudales = datos.caudales as Record<string, number>;
  const rendimiento = datos.rendimientoEnAlianza as Record<string, number>;
  const van = enAlianza(armado);
  let propio = caudales[PROPIO];
  for (const p of van) {
    propio += caudales[p] * rendimiento[p] * aporteDe(armado, p);
  }
  const cruces = datos.pocaAfinidad.filter((par) => par.every((p) => van.includes(p as PartidoId))).length;
  propio -= cruces * datos.restaPorPocaAfinidad;
  return [
    { id: "alianza", porcentaje: propio },
    { id: RIVAL, porcentaje: caudales[RIVAL] },
    ...ALIADOS.filter((p) => !van.includes(p)).map(
      (p): Candidatura => ({ id: p, porcentaje: caudales[p] }),
    ),
  ];
}

export function bancasDe(candidaturas: Candidatura[]): number[] {
  const emitidos = datos.padron * datos.participacion;
  const listas = candidaturas.map((c) => ({
    nombre: c.id,
    votos: Math.round((c.porcentaje / 100) * emitidos),
  }));
  return repartirBancas(listas, datos.padron * datos.pisoSobrePadron, config.bancas);
}

export interface ResultadoElectoral {
  candidaturas: (Candidatura & { bancas: number })[];
  gano: boolean;
}

/** Cada lista se mueve dentro del margen de error. Gana la más votada (Ley 1597, art. 9). */
export function elegir(armado: Armado, semilla: number): ResultadoElectoral {
  let s = semilla >>> 0;
  const sorteadas = estimar(armado).map((c) => {
    const [valor, siguiente] = azar(s);
    s = siguiente;
    return { ...c, porcentaje: Math.max(0, c.porcentaje + (valor * 2 - 1) * datos.margen) };
  });
  const bancas = bancasDe(sorteadas);
  const candidaturas = sorteadas.map((c, i) => ({ ...c, bancas: bancas[i] }));
  const [alianza, ...resto] = candidaturas;
  return { candidaturas, gano: resto.every((c) => alianza.porcentaje > c.porcentaje) };
}

/** La lista con nombres ficticios, alternando mujer y varón. */
export function nombrar(lista: PartidoId[]): Concejal[] {
  const usados: Record<string, number> = {};
  return lista.map((partido, i) => {
    const genero = i % 2 === 0 ? "mujeres" : "varones";
    const clave = `${partido}-${genero}`;
    const n = usados[clave] ?? 0;
    usados[clave] = n + 1;
    const persona = (candidatos as Record<string, Record<string, Omit<Concejal, "id" | "partido">[]>>)[
      partido
    ][genero][n];
    return { id: `${clave}-${n + 1}`, partido, ...persona };
  });
}

export interface Concejo {
  /** Primero los de la alianza en orden de lista: el número 1 es el viceintendente (art. 12). */
  concejales: Concejal[];
  /** Cuántos de los primeros son de tu lista. */
  propios: number;
  /** Los de tu lista que no entraron. */
  afuera: Concejal[];
}

export function concejoDe(armado: Armado, candidaturas: { id: string; bancas: number }[]): Concejo {
  const lista = nombrar(armado.lista);
  const propios = candidaturas[0].bancas;
  const otros = candidaturas
    .slice(1)
    .flatMap((c) => nombrar(Array(c.bancas).fill(c.id as PartidoId)));
  return {
    concejales: [...lista.slice(0, propios), ...otros],
    propios,
    afuera: lista.slice(propios),
  };
}

function lealtadInicial(concejal: Concejal, armado: Armado, preside: Concejal): number {
  const { partido } = concejal;
  let lealtad = (datos.lealtad as Record<string, number>)[partido] + concejal.ajuste;
  if (partido === armado.lista[0]) lealtad += datos.lealtadPorVice;
  if (partido !== PROPIO && partido !== RIVAL) {
    if (!enAlianza(armado).includes(partido)) lealtad += datos.lealtadAliadoAfuera;
    else lealtad += Math.round(datos.lealtadSinLugares * (1 - conforme(armado, partido)));
  }
  if (partido !== PROPIO && partido === preside.partido) lealtad += datos.lealtadPorPresidencia;
  return Math.max(0, Math.min(100, lealtad));
}

/**
 * Arma el Concejo con el que se gobierna. Preside alguien de la lista ganadora, que es la más
 * votada y por eso se queda con un empate (art. 28).
 */
export function asumir(armado: Armado, concejo: Concejo, presideId?: string): Gobierno {
  const deLaLista = concejo.concejales.slice(0, concejo.propios);
  const preside = deLaLista.find((c) => c.id === presideId) ?? deLaLista[0];
  const van = enAlianza(armado);
  return {
    concejo: concejo.concejales,
    aliados: concejo.concejales.filter((c) => van.includes(c.partido)).map((c) => c.id),
    preside: preside.id,
    lealtades: Object.fromEntries(
      concejo.concejales.map((c) => [c.id, lealtadInicial(c, armado, preside)]),
    ),
  };
}
