import { config } from "./config";
import type { Estado } from "./tipos";

/** Cuánto subieron los precios desde el primer mes. */
export function factorDePrecios(mes: number): number {
  return (1 + config.inflacionMensual) ** (mes - 1);
}

/** Las tasas prorrogadas quedan en los pesos de diciembre del año anterior. */
export function ingresos({ mes, subasDeTasas, prorrogado, concesion }: Estado): number {
  const { coparticipacion, tasas, transferencias } = config.ingresos;
  const indice = (m: number) =>
    (1 + config.inflacionMensual * config.indexacionDeIngresos) ** (m - 1);
  const mesDeLasTasas = prorrogado ? Math.floor((mes - 1) / 12) * 12 : mes;
  const deTasas = tasas * (1 + config.tasas.suba * subasDeTasas) * indice(mesDeLasTasas);
  const canon = concesion && mes >= concesion.desdeMes ? config.concesion.canon : 0;
  return Math.round((coparticipacion + transferencias + canon) * indice(mes) + deTasas);
}

export function gastosFijos({ mes, mantenimiento }: Estado): number {
  const { sueldos, servicios } = config.gastos;
  const canales = mantenimiento ? config.mantenimiento.costo : 0;
  return Math.round((sueldos + servicios + canales) * factorDePrecios(mes));
}

/** Monto y cuota de un préstamo pedido este mes, a precios de ese mes. */
export function prestamoDe(mes: number) {
  const { monto, cuota } = config.prestamo;
  const factor = factorDePrecios(mes);
  return { monto: Math.round(monto * factor), cuota: Math.round(cuota * factor) };
}

/** Tope del servicio anual de la deuda sobre los recursos (Ley 1597, art. 86). */
export function dentroDelTopeDeDeuda(cuota: number, cuotasPorAnio: number, ingresoMensual: number) {
  const tope = ingresoMensual * 12 * config.deuda.servicioMaximoSobreRecursos;
  return cuota * Math.min(12, cuotasPorAnio) <= tope;
}

/** Cuotas de obras y préstamos que vencen este mes. */
export function cuotas({ obras, cuotasDePrestamo, cuotaDePrestamo }: Estado): number {
  const deObras = obras.filter((o) => !o.terminada).reduce((suma, o) => suma + o.cuota, 0);
  return deObras + (cuotasDePrestamo > 0 ? cuotaDePrestamo : 0);
}

/** Se puede gastar quedando en rojo, pero solo hasta el descubierto máximo. */
export function alcanza(caja: number, costo: number): boolean {
  return caja - costo >= -config.descubiertoMaximo;
}
