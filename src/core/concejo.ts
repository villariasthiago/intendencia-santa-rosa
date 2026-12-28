import { config } from "./config";
import { buscarObra } from "./obras";
import {
  concejales,
  type Compromiso,
  type Concejal,
  type Estado,
  type Ordenanza,
  type Suceso,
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

/**
 * Las promesas sin cumplir cuestan lealtad propia y del bloque, y aprobación.
 * Al final del mandato (`todas`) se cobran aunque no haya llegado el plazo.
 */
export function revisarCompromisos(estado: Estado, todas = false) {
  const vence = (c: Compromiso) => !c.cumplido && (todas || estado.mes >= c.venceMes);
  const vencidos = estado.compromisos.filter(vence);
  const lealtades = { ...estado.lealtades };
  const { castigoPorIncumplir, castigoAlBloque, castigoEnAprobacion } = config.concejo;
  const bajar = (id: string, cuanto: number) => {
    lealtades[id] = Math.max(0, lealtades[id] - cuanto);
  };
  const sucesos: Suceso[] = vencidos.map((c) => {
    const quien = concejales.find((x) => x.id === c.concejalId)!;
    bajar(quien.id, castigoPorIncumplir);
    for (const otro of concejales) {
      if (otro.bloque === quien.bloque && otro.id !== quien.id) bajar(otro.id, castigoAlBloque);
    }
    const texto = `No cumpliste con ${quien.nombre}: ${buscarObra(c.obraId)!.nombre}.`;
    return { tipo: "promesaRota", texto, detalle: quien.nombre };
  });
  const compromisos = estado.compromisos.filter((c) => !vence(c));
  const aprobacion = -castigoEnAprobacion * vencidos.length;
  return { lealtades, compromisos, sucesos, aprobacion };
}
