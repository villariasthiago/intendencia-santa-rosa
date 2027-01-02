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
  /** Abre Presupuesto en la tarjeta de esa tasa. */
  verTasa(id: string): void;
  /** Marca un reclamo como el abierto y lo muestra en el mapa de fondo, sin cambiar de pantalla. */
  elegirMarcador(clave: string, barrio: string): void;
  /** Lleva al mapa con ese marcador a la vista. */
  verMarcador(clave: string, barrio: string): void;
  /** Abre Obras, donde está "En marcha". */
  verEnMarcha(): void;
  /** Pantalla de menos de 1000 px. */
  celu: boolean;
  /** Lo que está abierto dentro de la sección. */
  detalle?: string;
  abrir(detalle: string | undefined): void;
  abrirReclamo(r: Reclamo): void;
  /** Elegir sobre el mapa: el barrio de una obra, o las cuadras con "asfalto". */
  elegirEnMapa(que: string): void;
  /** Encuadra para elegir barrio: toda la ciudad, o el barrio desde el que se vino. */
  encuadrarParaElegir(): void;
  /** Aplica el arranque de una obra o de unas cuadras y muestra "En marcha". */
  empezarObra(resultado: Resultado): void;
  /** Abre Obras para elegir cuadras en ese barrio. */
  asfaltar(barrio: string): void;
  /** El selector de barrio o zona, para teclado y lector de pantalla. */
  lugar: HTMLElement;
}
