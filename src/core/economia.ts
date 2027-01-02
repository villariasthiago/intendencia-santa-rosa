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
  alicuota?: { desde: number; hasta: number; sobre: string };
  /** Tasa por un servicio: la ley limita su monto (Ley 1597, art. 109). */
  porServicio?: boolean;
}

export const tasas: Tasa[] = tasasJson;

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
  redondo((1 - Math.max(0, Math.min(config.tasas.topeDeSuba, valor))) / t.paso);

/** Cuánto deja de entrar por mes, sin inflación ni actividad. Negativo si se cobra más. */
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
  baseDe(t) * valorDe(estado, t) * (t.dependeDeLaActividad ? 1 + subida : 1);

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
  const enLaGente = costoDeRebajas(
    Object.fromEntries(tasas.map((t) => [t.id, pasosDe(estado, t.id)])),
  );
  const volvio = tasas
    .filter((t) => t.dependeDeLaActividad)
    .reduce((suma, t) => suma + baseDe(t) * valorDe(estado, t) * subida, 0);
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
