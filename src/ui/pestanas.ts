/** En qué pestaña de Obras va cada cosa. Sin DOM. */
import type { Estado, Obra } from "../core/tipos";

export type Pestana = "barrio" | "ciudad" | "marcha";
export const PESTANAS: Record<Pestana, string> = { barrio: "En un barrio", ciudad: "En la ciudad", marcha: "En marcha" };

/** Solo las obras de barrio preguntan dónde: las demás tienen lugar fijo o sirven a todos. */
export const pideBarrio = (o: Obra) => !o.ciudad && !o.grande;

export const andando = (e: Estado, o: Obra) => e.obras.some((x) => x.obraId === o.id && !x.terminada);

/** Cada obra está en una sola pestaña. */
export function pestanaDe(e: Estado, o: Obra): Pestana {
  if (andando(e, o)) return "marcha";
  return pideBarrio(o) ? "barrio" : "ciudad";
}

/** Las cuadras pedidas y sin terminar, sumadas por barrio. */
export function cuadrasEnObra(e: Estado): [string, number][] {
  const suma = new Map<string, number>();
  for (const c of e.cuadras ?? []) {
    if (!c.lista) suma.set(c.barrio, (suma.get(c.barrio) ?? 0) + 1);
  }
  return [...suma];
}

/** Cuántas cosas hay en "En marcha": obras, cuadras y reclamos ya resueltos. */
export const cuantasEnMarcha = (e: Estado) =>
  e.obras.filter((o) => !o.terminada).length + cuadrasEnObra(e).length + e.reclamos.filter((r) => r.arreglo).length;
