/** Dónde está parado el jugador y qué hace "atrás". Sin DOM. */
import type { Seccion } from "./marco";

export interface Pantalla {
  /** Sin sección, se ve el mapa. */
  seccion?: Seccion;
  /** Lo que se abrió dentro de la sección: un reclamo, una obra o una ordenanza. */
  detalle?: string;
  /** Una pantalla más adentro del detalle. */
  sub?: string;
  /** Tarjeta abierta sobre el mapa: la clave de un marcador o "barrio:Nombre". */
  tarjeta?: string;
  /** Eligiendo sobre el mapa del celular: el id de una obra de barrio o "asfalto". */
  enMapa?: string;
}

/** En el celular, a estas se entra desde Gestión. */
export const DE_GESTION: Seccion[] = ["presupuesto", "municipio", "diario", "calendario"];

/** Un paso para atrás. Devuelve nada cuando ya se está en el mapa pelado. */
export function volver(p: Pantalla): Pantalla | undefined {
  // La lista para elegir sin tocar vuelve al mapa de donde salió.
  if (p.seccion === "obras" && p.sub === "lista") return { enMapa: p.detalle };
  if (p.sub) return { seccion: p.seccion, detalle: p.detalle };
  if (p.enMapa) return { seccion: "obras" };
  if (p.detalle) return { seccion: p.seccion };
  if (p.seccion) return DE_GESTION.includes(p.seccion) ? { seccion: "gestion" } : {};
  if (p.tarjeta) return {};
  return undefined;
}

/** Los reclamos sin decidir que no tienen dónde marcarse. */
export const sinLugar = <R extends { barrio: string; arreglo?: unknown }>(reclamos: R[], lugares: string[]) =>
  reclamos.filter((r) => !r.arreglo && !lugares.includes(r.barrio));
