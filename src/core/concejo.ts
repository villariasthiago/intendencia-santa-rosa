import { config } from "./config";
import { buscarObra } from "./obras";
import {
  concejales,
  partidos,
  preside,
  type Compromiso,
  type Concejal,
  type Estado,
  type Ordenanza,
  type Suceso,
  type Voto,
} from "./tipos";

/** Con 12 bancas: 7 y 8 votos (Ley 1597, art. 163). */
export const MAYORIA = Math.floor(concejales.length / 2) + 1;
export const DOS_TERCIOS = Math.ceil((concejales.length * 2) / 3);

export type Regla = "simple" | "absoluta" | "dosTercios";

/** Ley 1597: arts. 33, 85 y 110. */
export function reglaDe(ordenanza: Ordenanza): Regla {
  if (ordenanza.tipo === "prestamo") return "dosTercios";
  if (ordenanza.tipo === "presupuesto" && !ordenanza.suba) return "simple";
  return "absoluta";
}

export const votosNecesarios = (regla: Regla) => (regla === "dosTercios" ? DOS_TERCIOS : MAYORIA);

/** En mayoría simple, el empate lo resuelve quien preside (art. 58 inc. 3). */
export function seAprueba(regla: Regla, votos: Voto[]): boolean {
  const aFavor = votos.filter((v) => v.aFavor).length;
  if (regla === "simple" && aFavor * 2 === votos.length) {
    return votos.some((v) => v.concejalId === preside && v.aFavor);
  }
  return aFavor >= votosNecesarios(regla);
}

export function claveDe(ordenanza: Ordenanza): string {
  if (ordenanza.tipo === "obra") return `obra:${ordenanza.obraId}`;
  if (ordenanza.tipo === "presupuesto" && ordenanza.suba) return "presupuesto:suba";
  return ordenanza.tipo;
}

/** La lealtad de arranque depende de la cercanía con el partido del intendente. */
export function lealtadesIniciales(partidoId: string): Record<string, number> {
  const partido = partidos.find((p) => p.id === partidoId);
  if (!partido) throw new Error(`Partido desconocido: ${partidoId}`);
  const { propio, cercano, otro } = config.concejo.lealtadInicial;
  return Object.fromEntries(
    concejales.map((c) => {
      const base =
        c.partido === partidoId ? propio : partido.cercanos.includes(c.partido) ? cercano : otro;
      return [c.id, base + c.ajuste];
    }),
  );
}

/** A qué intereses favorece y a cuáles perjudica cada ordenanza. */
export function interesesDe(ordenanza: Ordenanza): { favorece: string[]; perjudica: string[] } {
  if (ordenanza.tipo === "presupuesto") {
    return ordenanza.suba
      ? { favorece: ["cuentas"], perjudica: ["comercio"] }
      : { favorece: ["servicios"], perjudica: [] };
  }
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
  return { aprobada: seAprueba(reglaDe(ordenanza), votos), votos };
}

/**
 * Las promesas sin cumplir cuestan lealtad propia y del partido, y aprobación.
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
      if (otro.partido === quien.partido && otro.id !== quien.id) bajar(otro.id, castigoAlBloque);
    }
    const texto = `No cumpliste con ${quien.nombre}: ${buscarObra(c.obraId)!.nombre}.`;
    return { tipo: "promesaRota", texto, detalle: quien.nombre };
  });
  const compromisos = estado.compromisos.filter((c) => !vence(c));
  const aprobacion = -castigoEnAprobacion * vencidos.length;
  return { lealtades, compromisos, sucesos, aprobacion };
}
