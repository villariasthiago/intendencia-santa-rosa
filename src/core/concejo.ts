import { ajusteDeAreas, hayRebajaEn, haySubaEn, proyectoVigente } from "./areas";
import { config } from "./config";
import { buscarObra } from "./obras";
import {
  partidos,
  type Compromiso,
  type Concejal,
  type Estado,
  type Ordenanza,
  type Suceso,
  type Voto,
} from "./tipos";

/** Con 12 bancas: 7 y 8 votos (Ley 1597, art. 163). */
export const MAYORIA = Math.floor(config.bancas / 2) + 1;
export const DOS_TERCIOS = Math.ceil((config.bancas * 2) / 3);
/** Para sesionar hace falta la mayoría absoluta (art. 163; reglamento, art. 14). */
export const QUORUM = MAYORIA;

export type Regla = "simple" | "absoluta" | "dosTercios";

/** Ley 1597: arts. 33, 85, 100, 110 y 111. */
export function reglaDe(ordenanza: Ordenanza, estado?: Estado): Regla {
  // Rebajar tasas pide la mayoría de los miembros (art. 111) y subirlas, la de los presentes (art. 110).
  if (ordenanza.tipo === "presupuesto" && estado) {
    const proyecto = proyectoVigente(estado);
    if (hayRebajaEn(estado, proyecto) || haySubaEn(estado, proyecto)) return "absoluta";
  }
  if (ordenanza.tipo === "tramites" || ordenanza.tipo === "secretarias") return "simple";
  if (ordenanza.tipo === "prestamo" || ordenanza.tipo === "concesion") return "dosTercios";
  if (ordenanza.tipo === "presupuesto" && !ordenanza.suba) return "simple";
  return "absoluta";
}

export const votosNecesarios = (regla: Regla) => (regla === "dosTercios" ? DOS_TERCIOS : MAYORIA);

/** En mayoría simple, el empate lo resuelve quien preside (art. 58 inc. 3). */
export function seAprueba(regla: Regla, votos: Voto[], preside: string): boolean {
  const aFavor = votos.filter((v) => v.aFavor).length;
  if (regla === "simple" && aFavor * 2 === votos.length) {
    return votos.some((v) => v.concejalId === preside && v.aFavor);
  }
  return aFavor >= votosNecesarios(regla);
}

/** El PJ y los que rompieron con vos. */
export const esOpositor = (c: Concejal, estado: Estado) =>
  c.partido === "pj" || estado.pasados.includes(c.id);

/** El voto de la oposición sale más caro. */
export const obrasPorVoto = (c: Concejal, estado: Estado) =>
  esOpositor(c, estado) ? config.concejo.obrasPorVotoDelPj : 1;

export function claveDe(ordenanza: Ordenanza): string {
  if (ordenanza.tipo === "obra") return `obra:${ordenanza.obraId}`;
  if (ordenanza.tipo === "concesionServicio") return `concesionServicio:${ordenanza.servicio}`;
  if (ordenanza.tipo === "presupuesto" && ordenanza.suba) return "presupuesto:suba";
  return ordenanza.tipo;
}

/** A qué intereses favorece y a cuáles perjudica cada ordenanza. */
export function interesesDe(
  ordenanza: Ordenanza,
  estado?: Estado,
): { favorece: string[]; perjudica: string[] } {
  if (ordenanza.tipo === "presupuesto") {
    const proyecto = estado && proyectoVigente(estado);
    const recorta = !!proyecto && ajusteDeAreas(proyecto.areas, estado) < ajusteDeAreas(estado!.areas, estado) - 1;
    const rebaja = !!proyecto && hayRebajaEn(estado!, proyecto);
    const suba = !!proyecto && haySubaEn(estado!, proyecto);
    if (recorta || rebaja || suba) {
      return {
        favorece: [...(rebaja ? ["comercio"] : []), ...(recorta || suba ? ["cuentas"] : [])],
        perjudica: [...(recorta ? ["servicios"] : []), ...(suba && !rebaja ? ["comercio"] : [])],
      };
    }
    return ordenanza.suba
      ? { favorece: ["cuentas"], perjudica: ["comercio"] }
      : { favorece: ["servicios"], perjudica: [] };
  }
  if (ordenanza.tipo === "tramites") return { favorece: ["comercio", "cuentas"], perjudica: [] };
  if (ordenanza.tipo === "secretarias") return { favorece: ["cuentas"], perjudica: ["servicios"] };
  if (ordenanza.tipo === "concesionServicio") {
    return { favorece: ["cuentas", "comercio"], perjudica: ["servicios"] };
  }
  if (ordenanza.tipo === "prestamo") return { favorece: ["obras"], perjudica: ["cuentas"] };
  if (ordenanza.tipo === "concesion") {
    return { favorece: ["comercio", "cuentas"], perjudica: ["ambiente"] };
  }
  const ambiental = ordenanza.obraId !== "pavimento";
  return {
    favorece: ambiental ? ["obras", "servicios", "ambiente"] : ["obras", "comercio"],
    perjudica: ["cuentas"],
  };
}

/** Lo que pesa en el voto de un concejal. La pantalla muestra esta misma cuenta. */
export function cuentaDelVoto(concejal: Concejal, estado: Estado, ordenanza: Ordenanza) {
  const comprometido = estado.compromisos.some(
    (c) => c.concejalId === concejal.id && c.ordenanza === claveDe(ordenanza) && !c.votado,
  );
  const { pesoAprobacion, pesoInteres, puntosParaVotarAFavor } = config.concejo;
  const { favorece, perjudica } = interesesDe(ordenanza, estado);
  // El PRO sigue a la aprobación más que el resto.
  const peso = concejal.partido === "pro" ? config.concejo.pesoAprobacionDelPro : pesoAprobacion;
  const lealtad = estado.lealtades[concejal.id];
  const aprobacion = (estado.aprobacion - 50) * peso;
  const interes =
    (favorece.includes(concejal.interes) ? pesoInteres : 0) -
    (perjudica.includes(concejal.interes) ? pesoInteres : 0);
  const total = lealtad + aprobacion + interes;
  const necesita = puntosParaVotarAFavor;
  return { comprometido, lealtad, aprobacion, interes, total, necesita, aFavor: comprometido || total >= necesita };
}

export const votoDe = (concejal: Concejal, estado: Estado, ordenanza: Ordenanza): boolean =>
  cuentaDelVoto(concejal, estado, ordenanza).aFavor;

/**
 * `sinQuorum` indica que, si la oposición no baja al recinto, no se llega a sesionar. Que falte es una
 * conducta del juego; se puede compeler su asistencia (Ley 1597, art. 51).
 */
export function votar(
  estado: Estado,
  ordenanza: Ordenanza,
): { aprobada: boolean; votos: Voto[]; sinQuorum: boolean } {
  const votos = estado.concejo.map((c) => ({
    concejalId: c.id,
    aFavor: votoDe(c, estado, ordenanza),
  }));
  const aprobada = seAprueba(reglaDe(ordenanza, estado), votos, estado.preside);
  const ausentes = estado.concejo.filter((c, i) => esOpositor(c, estado) && !votos[i].aFavor);
  // Solo les conviene faltar cuando con todos sentados perderían.
  const sinQuorum = aprobada && estado.concejo.length - ausentes.length < QUORUM;
  return { aprobada, votos, sinQuorum };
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
    const quien = estado.concejo.find((x) => x.id === c.concejalId)!;
    bajar(quien.id, castigoPorIncumplir);
    for (const otro of estado.concejo) {
      if (otro.partido === quien.partido && otro.id !== quien.id) bajar(otro.id, castigoAlBloque);
    }
    const texto = `No cumpliste con ${quien.nombre}: ${buscarObra(c.obraId)!.nombre}.`;
    return { tipo: "promesaRota", texto, detalle: quien.nombre };
  });
  const compromisos = estado.compromisos.filter((c) => !vence(c));
  const aprobacion = -castigoEnAprobacion * vencidos.length;
  return { lealtades, compromisos, sucesos, aprobacion };
}

/** Una obra cumplida suma lealtad. Se llama cuando la obra prometida se pone en marcha. */
export function premiarCumplidas(estado: Estado, obraId: string): Record<string, number> {
  const lealtades = { ...estado.lealtades };
  for (const c of estado.compromisos) {
    if (c.obraId !== obraId || c.cumplido) continue;
    lealtades[c.concejalId] = Math.min(100, lealtades[c.concejalId] + config.aliados.lealtadPorCumplir);
  }
  return lealtades;
}

/**
 * Los aliados se desgastan mes a mes, y el PRO más cuando la gestión cae. El que baja del mínimo
 * se pasa a la oposición y no vuelve. Es conducta del juego, no una regla del Concejo.
 */
export function revisarAliados(estado: Estado, lealtades: Record<string, number>) {
  const { desgasteMensual, desgasteDelProConBajaAprobacion, aprobacionQueCuidaAlPro, seVa } =
    config.aliados;
  const nuevas = { ...lealtades };
  const sucesos: Suceso[] = [];
  const aliados: string[] = [];
  const pasados = [...estado.pasados];
  for (const id of estado.aliados) {
    const c = estado.concejo.find((x) => x.id === id)!;
    const mal = c.partido === "pro" && estado.aprobacion < aprobacionQueCuidaAlPro;
    nuevas[id] = Math.max(0, nuevas[id] - (mal ? desgasteDelProConBajaAprobacion : desgasteMensual));
    if (nuevas[id] >= seVa) {
      aliados.push(id);
      continue;
    }
    pasados.push(id);
    const partido = partidos.find((p) => p.id === c.partido)!.nombre;
    const texto = `${c.nombre} (${partido}) rompió con el oficialismo y pasa a la oposición.`;
    sucesos.push({ tipo: "seFue", texto, detalle: partido });
  }
  return { lealtades: nuevas, aliados, pasados, sucesos };
}
