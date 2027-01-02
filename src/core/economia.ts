/**
 * Tasas y economía privada. La recaudación base de cada tasa sale de RECAUDACION.md dividida 12;
 * cómo reacciona la actividad es ficticio. Sin DOM.
 */
import areasJson from "../data/areas.json";
import tasasJson from "../data/tasas.json";
import { config } from "./config";
import { parteEnPie } from "./municipio";
import type { Estado } from "./tipos";

export interface Tasa {
  id: string;
  nombre: string;
  /** Lo que deja de entrar por mes con cada paso. */
  porMes: number;
  /** Parte del valor de hoy que representa un paso: 1 es la tasa entera. */
  paso: number;
  beneficia: string;
  paga: string;
  deja: string;
  /** De cada peso que no se cobra, qué parte se consume y qué parte se invierte. El resto se guarda. */
  consumo: number;
  inversion: number;
  /** Recauda más si hay más actividad. */
  dependeDeLaActividad: boolean;
  /** El valor de la Tarifaria: lo que se ve y se escribe. Por dentro se guardan "pasos". */
  real: number;
  unidad: string;
  /** De a cuánto se mueve la barra, en esa unidad. */
  pasoReal: number;
  sobre: string;
  /** Hasta cuántas veces el valor de hoy. */
  tope?: number;
  /** Tasa por un servicio: la ley limita su monto (Ley 1597, art. 109). */
  porServicio?: boolean;
}

export const tasas: Tasa[] = tasasJson;

/** Las tasas por servicios tienen límite legal (Ley 1597, art. 109); el resto, del juego. */
export const topeDe = (t: Tasa) =>
  t.porServicio ? config.tasas.topeDeSuba : (t.tope ?? config.tasas.topeDeLasDemas);

/** Lo que de verdad se cobra: pasado el doble, cada vez paga menos gente. Curva ficticia. */
export function cobradoCon(valor: number) {
  const { cumplimientoDesde: desde, caidaDelCobro: caida } = config.tasas;
  return valor <= desde ? valor : valor * Math.exp(-(valor - desde) / caida);
}

const numero = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 3 });

/** "0,75 %", "$14.700" o "3 módulos". */
export function textoDeValor(t: Tasa, valor: number) {
  const n = t.real * valor;
  if (t.unidad === "$") return `$${Math.round(n).toLocaleString("es-AR")}`;
  return `${numero(n)} ${t.unidad}`;
}

/** Módulo de 2026. El de agua, habilitaciones y estacionamiento no se encontró. */
const MODULO = 210;
const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

/** Un ejemplo en plata de lo que paga alguien con ese valor. */
export function casoDe(t: Tasa, valor: number): string {
  // Los "pasos" se guardan con cuatro decimales: sin redondear, 1,2 sale 1,19999.
  const n = Math.round(t.real * valor * 1000) / 1000;
  switch (t.id) {
    case "seguridad": {
      // La escala que le toca a quien vende $10 M es la primera: 0,6 hoy.
      const alicuota = (n / t.real) * 0.6;
      return `Un comercio que vende $10 M por mes paga ${pesos(100000 * alicuota)} (${numero(alicuota)} %).`;
    }
    case "combustibles":
      return `Una estación que vende $100 M por mes paga ${pesos(100000 * n)}.`;
    case "servicios":
      return `Una casa con valor de referencia de $5 M paga ${pesos(50000 * n)} por mes, antes del coeficiente de zona y los mínimos.`;
    case "agua":
      return `Una casa que usa 18 m³ paga ${numero(18 * n)} módulos de consumo. Ese módulo no se encontró en pesos.`;
    case "habilitaciones":
      return "El valor en pesos del módulo de habilitaciones no se encontró.";
    case "construccion":
      return `Una casa de 100 m² paga ${pesos(100 * n)}.`;
    case "oficina":
      return `Sacar la licencia por 5 años cuesta ${pesos(n)}.`;
    case "publicidad":
      return `Un cartel de 2 m² paga ${pesos(2 * n * MODULO)} por mes.`;
    case "supermercados":
      return `Un supermercado de 1.000 m² paga ${pesos(1000 * n)} por año.`;
    case "espacio":
      return `Una empresa con 1 km de red paga ${numero(10 * n)} módulos por mes (${pesos(10 * n * 280)}).`;
    default:
      return "El valor en pesos del módulo de estacionamiento no se encontró.";
  }
}

const redondo = (n: number) => Math.round(n * 10000) / 10000;

/** Lo que recauda por mes al valor de 2027. */
export const baseDe = (t: Tasa) => t.porMes / t.paso;

/**
 * La rebaja se guarda en "pasos", como en las partidas viejas: admite decimales, y si es negativa la
 * tasa está más cara que en 2027.
 */
export const pasosDe = (estado: Estado, id: string) => estado.rebajas?.[id]?.pasos ?? 0;
export const valorCon = (t: Tasa, pasos: number) => redondo(1 - pasos * t.paso);
/** 1 es como hoy, 0 es sin cobrar. */
export const valorDe = (estado: Estado, t: Tasa) => valorCon(t, pasosDe(estado, t.id));
export const pasosPara = (t: Tasa, valor: number) =>
  redondo((1 - Math.max(0, Math.min(topeDe(t), valor))) / t.paso);

/** Lo mismo, contando a los que dejan de pagar cuando se sube mucho. Es lo que mueve la caja. */
export const perdidaCon = (pasos: Record<string, number>) =>
  tasas.reduce((suma, t) => suma + baseDe(t) * (1 - cobradoCon(valorCon(t, pasos[t.id] ?? 0))), 0);

/** Cuánto se deja de cobrar según el valor puesto (no lo recaudado). Negativo si está más caro. */
export const costoDeRebajas = (pasos: Record<string, number>) =>
  tasas.reduce((suma, t) => suma + t.porMes * (pasos[t.id] ?? 0), 0);

const recorteDeGasto = (estado: Estado) =>
  areasJson.reduce((suma, a) => suma + a.monto * parteEnPie(estado, a.id) * Math.max(0, -(estado.areas?.[a.id as never] ?? 0)), 0);

/** Entre 0 y 1: cuánto se anima a invertir la gente. */
export function confianza(estado: Estado): number {
  const a = config.actividad;
  const r = estado.resumen;
  let c = 1;
  if (estado.caja < 0 || estado.mesesEnRojo > 0) c -= a.pierdeEnRojo;
  if (r && r.ingresos < r.gastos + r.cuotas) c -= a.pierdeConDeficit;
  if (estado.cuotasDePrestamo > 0) c -= a.pierdeConDeuda;
  const seguidos = (estado.cambiosDeTasas ?? []).filter((m) => estado.mes - m < a.mesesDeCambiosSeguidos);
  if (seguidos.length > 1) c -= a.pierdeConCambiosSeguidos;
  return Math.max(a.confianzaMinima, redondo(c));
}

/** Cuánto del efecto ya llegó: nada durante la demora y después, de a poco. */
function avance(estado: Estado, desde: number): number {
  const demora =
    estado.tramites !== undefined && estado.mes > estado.tramites
      ? config.tramites.mesesHastaQueRinde
      : config.rebajas.mesesHastaLaActividad;
  return Math.max(0, Math.min(1, (estado.mes - desde - demora + 1) / config.actividad.mesesDeRampa));
}

/** Cuánto más (o menos) se mueve la economía respecto de 2027: 0,05 es un 5 % más. */
export function actividad(estado: Estado): number {
  const a = config.actividad;
  const anima = confianza(estado);
  let impulso = 0;
  for (const t of tasas) {
    const rebaja = estado.rebajas?.[t.id];
    if (!rebaja) continue;
    const circula = t.consumo + a.pesoDeLaInversion * t.inversion * anima;
    impulso += t.porMes * rebaja.pasos * circula * avance(estado, rebaja.desde);
  }
  // Lo que se recorta también se deja de gastar en la ciudad.
  if (impulso > 0) impulso = Math.max(0, impulso - a.frenoDelRecorte * recorteDeGasto(estado));
  let total = impulso / a.millonesPorCienPorCiento;
  const desde = estado.tramites;
  if (desde !== undefined && estado.mes - desde >= config.tramites.mesesHastaQueRinde) {
    total += config.tramites.actividad * anima;
  }
  return Math.max(-a.maxima, Math.min(a.maxima, total));
}

/** Lo que recauda cada mes una tasa, al valor vigente. Una tasa en 0 no recauda nada. */
export const recaudacionDe = (estado: Estado, t: Tasa, subida = actividad(estado)) =>
  baseDe(t) * cobradoCon(valorDe(estado, t)) * (t.dependeDeLaActividad ? 1 + subida : 1);

/** Lo perdido por las tasas en un mes dado (negativo si entra más) y lo que baja la coparticipación. */
export function efectoDeRebajas(estado: Estado) {
  const r = config.rebajas;
  const subida = actividad(estado);
  let tasasPerdidas = 0;
  let coparticipacion = 0;
  for (const t of tasas) {
    tasasPerdidas += baseDe(t) - recaudacionDe(estado, t, subida);
    const rebaja = estado.rebajas?.[t.id];
    if (rebaja && estado.mes - rebaja.desde >= r.mesesHastaLaCoparticipacion) {
      coparticipacion += Math.max(0, t.porMes * rebaja.pasos) * r.pierdeDeCoparticipacion;
    }
  }
  return { tasas: tasasPerdidas, coparticipacion };
}

/** Los números de la pantalla Economía. Los índices arrancan en 100. Todo ficticio. */
export function indices(estado: Estado) {
  const subida = actividad(estado);
  const anima = confianza(estado);
  const enLaGente = perdidaCon(
    Object.fromEntries(tasas.map((t) => [t.id, pasosDe(estado, t.id)])),
  );
  const volvio = tasas
    .filter((t) => t.dependeDeLaActividad)
    .reduce((suma, t) => suma + baseDe(t) * cobradoCon(valorDe(estado, t)) * subida, 0);
  const indice = (peso: number) => Math.round(100 * (1 + subida * peso));
  return {
    enLaGente,
    volvio,
    inversion: indice(config.actividad.pesoDeLaInversion * anima),
    locales: indice(0.6),
    empleo: indice(0.8),
    confianza: Math.round(anima * 100),
  };
}
