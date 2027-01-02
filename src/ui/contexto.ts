/** Lo que una sección del panel necesita de la pantalla. */
import type { Estado, Reclamo, Resultado } from "../core/tipos";
import type { Mapa } from "./mapa";

export interface Contexto {
  mapa: Mapa;
  /** Clave del marcador elegido y barrio tocado en el mapa. */
  elegido?: string;
  barrio?: string;
  cambiar(estado: Estado): void;
  aplicar(resultado: Resultado): void;
  dibujar(): void;
  /** Aplica lo decidido sobre un reclamo y pasa al siguiente sin decidir. */
  decidir(reclamo: Reclamo, resultado: Resultado): void;
  soltarMarcador(): void;
  verConcejo(clave: string): void;
  /** Lleva el mapa al reclamo. */
  verMarcador(clave: string, barrio: string): void;
  /** Abre Obras para elegir cuadras en ese barrio. */
  asfaltar(barrio: string): void;
  /** Abre Obras, donde está "En marcha". */
  verEnMarcha(): void;
  /** El selector de barrio o zona, para teclado y lector de pantalla. */
  lugar: HTMLElement;
}
