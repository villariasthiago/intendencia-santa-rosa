/** Reparto de bancas por D'Hondt (Ley 1593, arts. 3 y 12). */
import datos from "../data/elecciones.json";
import { concejales } from "./tipos";

export interface Lista {
  nombre: string;
  votos: number;
}

/** Bancas de cada lista. Con cocientes iguales entra primero la lista más votada. */
export function repartirBancas(listas: Lista[], minimo: number, bancas: number): number[] {
  const cocientes = listas.flatMap((lista, indice) =>
    lista.votos < minimo
      ? []
      : Array.from({ length: bancas }, (_, i) => ({
          indice,
          valor: lista.votos / (i + 1),
          votos: lista.votos,
        })),
  );
  cocientes.sort((a, b) => b.valor - a.valor || b.votos - a.votos);
  const reparto = listas.map(() => 0);
  for (const { indice } of cocientes.slice(0, bancas)) reparto[indice]++;
  return reparto;
}

/** El reparto del Concejo con el que se juega. */
export const bancasPorLista = () =>
  repartirBancas(datos.listas, datos.padron * datos.pisoSobrePadron, concejales.length);
