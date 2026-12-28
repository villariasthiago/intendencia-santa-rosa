import { config } from "./config";
import { buscarObra } from "./obras";
import {
  concejales,
  type Compromiso,
  type Concejal,
  type Estado,
  type Ordenanza,
  type Voto,
} from "./tipos";

export const MAYORIA = Math.floor(concejales.length / 2) + 1;

export function claveDe(ordenanza: Ordenanza): string {
  return ordenanza.tipo === "obra" ? `obra:${ordenanza.obraId}` : ordenanza.tipo;
}

/** A qué intereses favorece y a cuáles perjudica cada ordenanza. */
export function interesesDe(ordenanza: Ordenanza): { favorece: string[]; perjudica: string[] } {
  if (ordenanza.tipo === "tasas") return { favorece: ["cuentas"], perjudica: ["comercio"] };
  if (ordenanza.tipo === "prestamo") return { favorece: ["obras"], perjudica: ["cuentas"] };
  const ambiental = ordenanza.obraId !== "pavimento";
  return {
    favorece: ambiental ? ["obras", "servicios", "ambiente"] : ["obras", "comercio"],
    perjudica: ["cuentas"],
  };
}

export function votoDe(concejal: Concejal, estado: Estado, ordenanza: Ordenanza): boolean {
  const comprometido = estado.compromisos.some(
    (c) => c.concejalId === concejal.id && c.ordenanza === claveDe(ordenanza) && !c.votado,
  );
  if (comprometido) return true;
  const { pesoAprobacion, pesoInteres, puntosParaVotarAFavor } = config.concejo;
  const { favorece, perjudica } = interesesDe(ordenanza);
  let puntos = estado.lealtades[concejal.id];
  puntos += (estado.aprobacion - 50) * pesoAprobacion;
  if (favorece.includes(concejal.interes)) puntos += pesoInteres;
  if (perjudica.includes(concejal.interes)) puntos -= pesoInteres;
  return puntos >= puntosParaVotarAFavor;
}

export function votar(estado: Estado, ordenanza: Ordenanza): { aprobada: boolean; votos: Voto[] } {
  const votos = concejales.map((c) => ({
    concejalId: c.id,
    aFavor: votoDe(c, estado, ordenanza),
  }));
  return { aprobada: votos.filter((v) => v.aFavor).length >= MAYORIA, votos };
}

/** Las promesas vencidas sin cumplir cuestan lealtad. */
export function revisarCompromisos(estado: Estado) {
  const vence = (c: Compromiso) => !c.cumplido && estado.mes >= c.venceMes;
  const vencidos = estado.compromisos.filter(vence);
  const lealtades = { ...estado.lealtades };
  const sucesos = vencidos.map((c) => {
    lealtades[c.concejalId] = Math.max(
      0,
      lealtades[c.concejalId] - config.concejo.castigoPorIncumplir,
    );
    const quien = concejales.find((x) => x.id === c.concejalId)!.nombre;
    return `No cumpliste con ${quien}: ${buscarObra(c.obraId)!.nombre}.`;
  });
  const compromisos = estado.compromisos.filter((c) => !vence(c));
  return { lealtades, compromisos, sucesos };
}
