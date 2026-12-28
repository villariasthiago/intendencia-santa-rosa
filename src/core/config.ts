import datos from "../data/config.json";

export interface Config {
  ficticio: boolean;
  mesesDeMandato: number;
  aprobacionMinima: number;
  mesesConCajaNegativaParaPerder: number;
}

export const config: Config = datos;
