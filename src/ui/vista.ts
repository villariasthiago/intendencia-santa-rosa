/** Lo que tiene que saber hacer cada dibujo del mapa, sea el 3D o el simple. */
import type { FeatureCollection } from "geojson";
import type { Punto } from "../core/geo";
import { icono } from "./iconos";
import type { Marcador } from "./marcadores";

export interface Toque {
  punto: Punto;
  plaza?: string;
  /** La zona cuyo dibujo se tocó, aunque el punto caiga fuera (las vías son una línea). */
  zona?: string;
}

export interface Capas {
  barrios: FeatureCollection;
  zonas: FeatureCollection;
  plazas: FeatureCollection;
}

/** Cuánto del mapa queda tapado por cada lado, en píxeles. */
export interface Margenes {
  arriba: number;
  derecha: number;
  abajo: number;
  izquierda: number;
}

export interface Vista {
  /** Solo toma nota: el mapa queda quieto hasta el próximo encuadre. */
  margenes(tapado: Margenes): void;
  /** Lleva el centro a la parte libre. Se usa al abrir la vista. */
  centrar(): void;
  resaltar(barrio?: string, zona?: string): void;
  acercarA(puntos: Punto[], zoomMaximo: number, margen: number): void;
  irA(punto: Punto): void;
  poner(marcador: Marcador, punto: Punto, elegido: boolean, alTocar: () => void): void;
  quitar(clave: string): void;
  destruir(): void;
}

export type CrearVista = (
  contenedor: HTMLElement,
  capas: Capas,
  alTocar: (toque: Toque) => void,
  alFallar: () => void,
) => Promise<Vista>;

export const PLAZA_SIN_NOMBRE = "Plaza o parque sin nombre en OSM";

export async function cargarGeo(capa: string): Promise<FeatureCollection> {
  const respuesta = await fetch(`${import.meta.env.BASE_URL}geo/${capa}.geojson`);
  if (!respuesta.ok) throw new Error(`No se pudo cargar ${capa}: ${respuesta.status}`);
  return respuesta.json();
}

/** Figura y texto accesible de un marcador: iguales en las dos vistas. */
export function vestirMarcador(elemento: HTMLElement, m: Marcador, elegido: boolean) {
  elemento.classList.remove(...[...elemento.classList].filter((c) => /^(reclamo|obra|en-|elegido)/.test(c)));
  elemento.classList.add("pin", ...m.clase.split(" "), ...(elegido ? ["elegido"] : []));
  const figura = document.createElement("span");
  figura.style.setProperty("--color", m.color);
  figura.append(icono(m.dibujo, 26));
  if (elegido) {
    const rotulo = document.createElement("b");
    rotulo.textContent = m.barrio;
    figura.append(rotulo);
  }
  elemento.replaceChildren(figura);
  elemento.title = m.texto;
  elemento.tabIndex = 0;
  elemento.setAttribute("role", "button");
  elemento.setAttribute("aria-label", m.texto);
}
