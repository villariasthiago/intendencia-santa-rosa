/**
 * Reelección al mes 48 contra el PJ. Los votos y lo que pesa cada cosa son ficticios. Sin DOM.
 */
import datos from "../data/elecciones.json";
import { azar } from "./azar";
import { detalleDeGastos, factorDePrecios } from "./caja";
import { ALIADOS, PROPIO, RIVAL, type Candidatura } from "./campania";
import { config } from "./config";
import { abstencion, detalleDelElectorado, electoradoDe } from "./electorado";
import { removibles, municipioDe } from "./municipio";
import { deuda, obrasTerminadas } from "./puntaje";
import { baseDe, tasas, valorDe } from "./economia";
import type { Estado, PartidoId } from "./tipos";

export interface Reeleccion {
  candidaturas: Candidatura[];
  gano: boolean;
  /** Puntos que sumó o restó cada parte de la gestión. */
  gestion: { nombre: string; puntos: number }[];
  /** Aliados que siguieron hasta el final. */
  aliados: PartidoId[];
  /** Cómo quedó tu electorado y cuánto voto te costó. Falta en partidas terminadas antes. */
  electorado?: { valor: number; abstencion: number; detalle: { nombre: string; puntos: number }[] };
}

const entre = (n: number, maximo: number) => Math.max(-maximo, Math.min(maximo, n));
const unDecimal = (n: number) => Math.round(n * 10) / 10;

export function gestionDe(e: Estado): Reeleccion["gestion"] {
  const r = config.reeleccion;
  const resto = (e.caja - deuda(e)) / (config.cajaInicial * factorDePrecios(e.mes));
  const generados = e.proximoReclamo - 1 - e.vueltas;
  const protestas = e.reclamos.filter((x) => x.gravedad === "protesta").length;
  return [
    { nombre: "Desgaste de gobernar", puntos: -r.desgasteDeGobernar },
    { nombre: "Aprobación", puntos: (e.aprobacion - r.aprobacionNeutra) * r.porPuntoDeAprobacion },
    // La deuda, el déficit y la actividad pesan en "Tu electorado".
    { nombre: "Caja que dejás", puntos: entre(resto, 1) * r.cuentas },
    { nombre: "Obras", puntos: Math.min(1, obrasTerminadas(e) / config.puntaje.obrasDeReferencia) * r.obras },
    {
      nombre: "Reclamos",
      puntos: ((generados > 0 ? Math.min(1, e.reclamosResueltos / generados) : 0) - 0.5) * r.reclamos -
        protestas * r.porProtesta,
    },
  ].map((g) => ({ nombre: g.nombre, puntos: unDecimal(g.puntos) }));
}

/** Cada aliado que sigue aporta según su lealtad; el que se fue compite solo. */
export function estimarReeleccion(e: Estado): { candidaturas: Candidatura[]; aliados: PartidoId[] } {
  const caudales = datos.caudales as Record<string, number>;
  const rendimiento = datos.rendimientoEnAlianza as Record<string, number>;
  const { lealtadPlena, aporteMinimo } = config.reeleccion;
  let propio = caudales[PROPIO];
  const aliados: PartidoId[] = [];
  const solos: Candidatura[] = [];
  for (const partido of ALIADOS) {
    const suyos = e.concejo.filter((c) => c.partido === partido && e.aliados.includes(c.id));
    if (suyos.length === 0) {
      solos.push({ id: partido, porcentaje: caudales[partido] });
      continue;
    }
    const lealtad = suyos.reduce((n, c) => n + e.lealtades[c.id], 0) / suyos.length;
    const aporte = aporteMinimo + (1 - aporteMinimo) * Math.min(1, lealtad / lealtadPlena);
    propio += caudales[partido] * rendimiento[partido] * aporte;
    aliados.push(partido);
  }
  const puntos = gestionDe(e).reduce((n, g) => n + g.puntos, 0);
  return {
    candidaturas: [
      { id: "alianza", porcentaje: Math.max(0, propio + puntos - abstencion(e)) },
      { id: RIVAL, porcentaje: Math.max(0, caudales[RIVAL] - puntos * config.reeleccion.parteQuePierdeElRival) },
      ...solos,
    ],
    aliados,
  };
}

export function reelegir(e: Estado): Reeleccion {
  const { candidaturas, aliados } = estimarReeleccion(e);
  let s = e.azar >>> 0;
  const sorteadas = candidaturas.map((c) => {
    const [valor, siguiente] = azar(s);
    s = siguiente;
    return { ...c, porcentaje: unDecimal(Math.max(0, c.porcentaje + (valor * 2 - 1) * datos.margen)) };
  });
  const [alianza, ...otros] = sorteadas;
  return {
    candidaturas: sorteadas,
    gano: otros.every((c) => alianza.porcentaje > c.porcentaje),
    gestion: gestionDe(e),
    aliados,
    electorado: { valor: electoradoDe(e).valor, abstencion: abstencion(e), detalle: detalleDelElectorado(e) },
  };
}

/** Cómo recibiste el municipio y cómo lo dejás. Los montos, en pesos de 2027. */
export function antesYDespues(e: Estado) {
  const gasto = Object.values(detalleDeGastos(e)).reduce((a, b) => a + b, 0) / factorDePrecios(e.mes);
  const { personal, bienesYServicios, transferencias, deuda: servicio } = config.gastos;
  // Pesa cada tasa según lo que recauda.
  const tasaMedia =
    tasas.reduce((n, t) => n + baseDe(t) * valorDe(e, t), 0) / tasas.reduce((n, t) => n + baseDe(t), 0);
  return {
    gasto: [personal + bienesYServicios + transferencias + servicio, gasto],
    tasas: [100, Math.round(tasaMedia * 100)],
    cargos: [removibles.length, removibles.length - municipioDe(e).removidos.length],
    caja: [config.cajaInicial, e.caja],
    deuda: [0, deuda(e)],
  };
}
