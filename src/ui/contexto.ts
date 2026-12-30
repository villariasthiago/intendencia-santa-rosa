/** Lo que una sección del panel necesita de la pantalla. */
import type { Estado, Resultado } from "../core/tipos";
import type { Mapa } from "./mapa";

export interface Contexto {
  mapa: Mapa;
  /** Clave del marcador elegido y barrio tocado en el mapa. */
  elegido?: string;
  barrio?: string;
  cambiar(estado: Estado): void;
  aplicar(resultado: Resultado): void;
  dibujar(): void;
  verConcejo(clave: string): void;
  /** Lleva el mapa al reclamo. */
  verMarcador(clave: string, barrio: string): void;
  /** El selector de barrio o zona, para teclado y lector de pantalla. */
  lugar: HTMLElement;
}
