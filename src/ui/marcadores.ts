/** Qué marcadores van en el mapa según el estado de la partida. Sin DOM. */
import { buscarObra } from "../core/obras";
import { plantillaDe } from "../core/reclamos";
import type { Estado, ObraEnMarcha, Reclamo } from "../core/tipos";
import { temaDe } from "./temas";

export interface Marcador {
  clave: string;
  barrio: string;
  /** Define el punto dentro del barrio. */
  semilla: number;
  /** Color del tema y clave del dibujo. */
  color: string;
  dibujo: string;
  clase: string;
  texto: string;
  /** Los de número más alto se dibujan arriba. */
  orden: number;
}

const GRAVEDAD = { nuevo: "nuevo", grave: "grave", protesta: "con protesta" };
const ORDEN = { nuevo: 2, grave: 3, protesta: 4 };

export const claveDeReclamo = (r: Reclamo) => `reclamo:${r.id}`;

/** Número estable a partir de un texto (FNV-1a). */
export function semillaDe(texto: string): number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

function deReclamo(r: Reclamo): Marcador {
  const p = plantillaDe(r);
  const situacion = r.arreglo ? "en arreglo" : GRAVEDAD[r.gravedad];
  return {
    clave: claveDeReclamo(r),
    barrio: r.barrio,
    // Por problema y barrio: si el parche falla, vuelve al mismo lugar.
    semilla: semillaDe(`${r.plantillaId}|${r.barrio}`),
    color: temaDe(p.tipo).color,
    dibujo: temaDe(p.tipo).dibujo,
    clase: `reclamo-${r.gravedad}${r.arreglo ? " en-arreglo" : ""}`,
    texto: `${p.titulo}, ${r.barrio}: ${situacion}`,
    orden: r.arreglo ? 0 : ORDEN[r.gravedad],
  };
}

function deObra(o: ObraEnMarcha, barrio: string): Marcador {
  const obra = buscarObra(o.obraId)!;
  return {
    clave: `obra:${o.obraId}:${barrio}`,
    barrio,
    semilla: semillaDe(`obra:${o.obraId}|${barrio}`),
    color: o.terminada ? "#40741f" : "#12383f",
    dibujo: obra.id,
    clase: o.terminada ? "obra-terminada" : "obra-en-marcha",
    texto: `${obra.nombre}, ${barrio}: ${o.terminada ? "terminada" : "en marcha"}`,
    orden: 0,
  };
}

export function marcadoresDe(estado: Estado): Marcador[] {
  return [
    ...estado.obras.flatMap((o) => {
      const lugar = o.barrio ?? buscarObra(o.obraId)!.zona;
      return lugar ? [deObra(o, lugar)] : [];
    }),
    ...estado.reclamos.map(deReclamo),
  ];
}
