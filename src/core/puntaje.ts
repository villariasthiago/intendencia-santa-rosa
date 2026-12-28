import { config } from "./config";
import type { Estado } from "./tipos";

const tope = (x: number) => Math.max(0, Math.min(1, x));

/** De 0 a 100: aprobación, caja, obras terminadas y reclamos resueltos. */
export function puntaje(estado: Estado): number {
  const { pesos, cajaDeReferencia, obrasDeReferencia } = config.puntaje;
  const generados = estado.proximoReclamo - 1 - estado.vueltas;
  const terminadas = estado.obras.filter((o) => o.terminada).length;
  return Math.round(
    pesos.aprobacion * tope(estado.aprobacion / 100) +
      pesos.caja * tope(estado.caja / cajaDeReferencia) +
      pesos.obras * tope(terminadas / obrasDeReferencia) +
      pesos.reclamos * tope(generados ? estado.reclamosResueltos / generados : 0),
  );
}
