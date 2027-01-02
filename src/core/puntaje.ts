import { factorDePrecios } from "./caja";
import { config } from "./config";
import { buscarObra } from "./obras";
import type { Estado } from "./tipos";

const tope = (x: number) => Math.max(0, Math.min(1, x));

export interface Desglose {
  aprobacion: number;
  caja: number;
  obras: number;
  reclamos: number;
  total: number;
}

/** Lo que todavía se debe del préstamo. */
export function deuda({ cuotasDePrestamo, cuotaDePrestamo }: Estado): number {
  return cuotasDePrestamo * cuotaDePrestamo;
}

/** Obras terminadas: las grandes cuentan por varias, y cada tantas cuadras asfaltadas, una. */
export function obrasTerminadas(estado: Estado): number {
  const porCuadras = Math.floor((estado.cuadras ?? []).filter((c) => c.lista).length / config.cuadras.porObra);
  return porCuadras + estado.obras
    .filter((o) => o.terminada)
    .reduce(
      (n, o) => n + (buscarObra(o.obraId)!.grande ? config.puntaje.obrasPorObraGrande : 1),
      0,
    );
}

/** De 0 a 100: aprobación, caja sin deuda, obras terminadas y reclamos resueltos. */
export function desglosar(estado: Estado): Desglose {
  const { pesos, cajaDeReferencia, obrasDeReferencia } = config.puntaje;
  const generados = estado.proximoReclamo - 1 - estado.vueltas;
  const partes = {
    aprobacion: pesos.aprobacion * tope(estado.aprobacion / 100),
    caja: pesos.caja * tope((estado.caja - deuda(estado)) / (cajaDeReferencia * factorDePrecios(estado.mes))),
    obras: pesos.obras * tope(obrasTerminadas(estado) / obrasDeReferencia),
    reclamos: pesos.reclamos * tope(generados ? estado.reclamosResueltos / generados : 0),
  };
  const total = Math.round(partes.aprobacion + partes.caja + partes.obras + partes.reclamos);
  return { ...partes, total };
}

export function puntaje(estado: Estado): number {
  return desglosar(estado).total;
}
