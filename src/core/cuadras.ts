/** Asfalto cuadra por cuadra. El costo sale del presupuesto 2027; ritmo y efectos son ficticios. Sin DOM. */
import totales from "../data/cuadras-por-barrio.json";
import { alcanza, factorDePrecios } from "./caja";
import { config } from "./config";
import { plantillaDe } from "./reclamos";
import { type CuadraPedida, type Estado, type Resultado, type Suceso } from "./tipos";

/** Cuadras de tierra de cada barrio según OpenStreetMap. */
export const deTierra = totales as Record<string, number>;

export const cuadrasDe = (e: Estado): CuadraPedida[] => e.cuadras ?? [];
export const asfaltadas = (e: Estado) => cuadrasDe(e).filter((c) => c.lista);
export const costoDeCuadras = (cuantas: number, mes: number) =>
  Math.round(cuantas * config.cuadras.costo * factorDePrecios(mes));
/** Cuántas más se pueden pedir este mes. */
export const cupoDeCuadras = (e: Estado) => config.cuadras.porMes - cuadrasDe(e).filter((c) => !c.lista).length;
/** Cuántas hacen falta en un barrio para que se cierren sus reclamos de calles de tierra. */
export const metaDe = (barrio: string) =>
  Math.ceil((deTierra[barrio] ?? 0) * config.cuadras.parteQueCierraReclamos);
export const asfaltadasEn = (e: Estado, barrio: string) =>
  asfaltadas(e).filter((c) => c.barrio === barrio).length;

/** Se pagan al confirmar y quedan listas al cerrar el mes. */
export function asfaltar(e: Estado, elegidas: { id: string; barrio: string }[]): Resultado {
  const no = (motivo: string): Resultado => ({ ok: false, motivo });
  if (e.fin) return no("La partida ya terminó.");
  if (elegidas.length === 0) return no("Elegí al menos una cuadra.");
  if (elegidas.length > cupoDeCuadras(e)) return no(`Se pueden hacer hasta ${config.cuadras.porMes} cuadras por mes.`);
  const ids = new Set(cuadrasDe(e).map((c) => c.id));
  for (const { id, barrio } of elegidas) {
    if (ids.has(id)) return no("Esa cuadra ya está pedida o asfaltada.");
    if (!(barrio in deTierra)) return no("En ese barrio no hay cuadras de tierra para asfaltar.");
    ids.add(id);
  }
  const costo = costoDeCuadras(elegidas.length, e.mes);
  if (!alcanza(e.caja, costo)) return no("No alcanza la caja.");
  const nuevas = elegidas.map(({ id, barrio }) => ({ id, barrio, lista: false }));
  return { ok: true, estado: { ...e, caja: e.caja - costo, cuadras: [...cuadrasDe(e), ...nuevas] } };
}

/** Cierre de mes: lo pedido queda asfaltado y suma aprobación cada tantas cuadras. */
export function avanzarCuadras(e: Estado) {
  const pedidas = cuadrasDe(e).filter((c) => !c.lista);
  const sucesos: Suceso[] = [];
  if (pedidas.length === 0) return { cuadras: e.cuadras, aprobacion: 0, sucesos };
  const antes = asfaltadas(e).length;
  const cada = config.cuadras.porPuntoDeAprobacion;
  const barrios = [...new Set(pedidas.map((c) => c.barrio))];
  const cuantas = pedidas.length === 1 ? "1 cuadra" : `${pedidas.length} cuadras`;
  sucesos.push({ tipo: "inauguracion", texto: `Asfalto nuevo: ${cuantas} (${barrios.join(", ")}).`, detalle: "asfalto" });
  return {
    cuadras: cuadrasDe(e).map((c) => ({ ...c, lista: true })),
    aprobacion: Math.floor((antes + pedidas.length) / cada) - Math.floor(antes / cada),
    sucesos,
  };
}

/** Con el barrio suficientemente asfaltado, sus reclamos de calles de tierra se cierran. */
export function loResuelveElAsfalto(plantillaId: string, barrio: string, e: Estado): boolean {
  // Sin cuadras no hay nada que mirar: se pregunta por cada reclamo, todos los meses.
  if (!e.cuadras?.length) return false;
  const p = plantillaDe({ plantillaId });
  if (p.ajeno || p.tipo !== "calles de tierra") return false;
  const meta = metaDe(barrio);
  return meta > 0 && asfaltadasEn(e, barrio) >= meta;
}
