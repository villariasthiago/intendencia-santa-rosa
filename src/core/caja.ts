import { ajusteDeAreas, efectoDeRebajas, faltaDeCobro } from "./areas";
import { config } from "./config";
import { ahorros } from "./municipio";
import type { Estado } from "./tipos";

/** Cuánto subieron los precios desde el primer mes. */
export function factorDePrecios(mes: number): number {
  return (1 + config.inflacionMensual) ** (mes - 1);
}

/**
 * Lo que entra en el mes, por origen y sin redondear. La base es el Presupuesto 2027 dividido por 12.
 * Las tasas prorrogadas quedan en los pesos de diciembre del año anterior.
 */
export function detalleDeIngresos(estado: Estado) {
  const { mes, subasDeTasas, prorrogado, concesion, mtmDesde } = estado;
  const base = config.ingresos;
  const indice = (m: number) =>
    (1 + config.inflacionMensual * config.indexacionDeIngresos) ** (m - 1);
  const hoy = indice(mes);
  const prorroga = prorrogado ? Math.floor((mes - 1) / 12) * 12 : mes;
  const mesDeLasTasas = Math.min(prorroga, mtmDesde ?? mes);
  const rebajas = efectoDeRebajas(estado);
  const canon = concesion && mes >= concesion.desdeMes ? config.concesion.canon : 0;
  return {
    tasas:
      (base.tasas * (1 + config.tasas.suba * subasDeTasas) * (1 - faltaDeCobro(estado)) - rebajas.tasas) *
      indice(mesDeLasTasas),
    otrosPropios: (base.otrosPropios + canon) * hoy,
    provinciales:
      (base.provinciales + base.aportesProvinciales + base.recursosDeCapital - rebajas.coparticipacion) *
      hoy,
    // Plata de años anteriores: no se repite.
    superavit: mes <= config.mesesConSuperavitAnterior ? base.superavitAnterior * hoy : 0,
  };
}

export function ingresos(estado: Estado): number {
  return Math.round(Object.values(detalleDeIngresos(estado)).reduce((a, b) => a + b, 0));
}

/** Lo que sale solo cada mes. Obras y reclamos se pagan con lo que queda. */
export function detalleDeGastos(estado: Estado) {
  const { mes, mantenimiento, areas } = estado;
  const { personal, bienesYServicios, transferencias, deuda } = config.gastos;
  const hoy = factorDePrecios(mes);
  const ahorro = ahorros(estado);
  return {
    personal: (personal - ahorro.personal) * hoy,
    bienesYServicios: (bienesYServicios - ahorro.resto) * hoy,
    transferencias: (transferencias + deuda) * hoy,
    mantenimiento: mantenimiento ? config.mantenimiento.costo * hoy : 0,
    ajusteDeAreas: ajusteDeAreas(areas, estado) * hoy,
  };
}

export function gastosFijos(estado: Estado): number {
  return Math.round(Object.values(detalleDeGastos(estado)).reduce((a, b) => a + b, 0));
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
