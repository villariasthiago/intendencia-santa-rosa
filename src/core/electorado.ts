/**
 * "Tu electorado": qué tan conforme está el votante liberal. Los puntos son ficticios. Sin DOM.
 */
import { ajusteDeAreas, actividad, costoDeRebajas, pasosDe, tasas } from "./areas";
import { config } from "./config";
import { municipioDe } from "./municipio";
import type { Electorado, Estado } from "./tipos";

const entre = (n: number, maximo: number) => Math.max(-maximo, Math.min(maximo, n));
const unDecimal = (n: number) => Math.round(n * 10) / 10;

const rebajasDe = (e: Estado) => costoDeRebajas(Object.fromEntries(tasas.map((t) => [t.id, pasosDe(e, t.id)])));

/** Lo hecho en cada tipo de reforma. Si alguno crece, hubo una reforma. */
function marcaDe(e: Estado): number[] {
  const m = municipioDe(e);
  return [
    rebajasDe(e),
    0 - ajusteDeAreas(e.areas, e),
    m.removidos.length,
    Object.keys(m.concesiones).length + (e.concesion ? 1 : 0),
    Object.keys(m.cierres).length + Object.keys(m.fusiones).length,
    [e.tramites, m.secretarias, m.temporarios, m.congelado, m.retiros].filter((x) => x !== undefined).length,
  ];
}

/** Una partida sin este dato arranca en el valor inicial, y el año sin reformas se cuenta desde ahí. */
export const electoradoDe = (e: Estado): Electorado =>
  e.electorado ?? {
    valor: config.electorado.inicial,
    superavit: 0,
    deficit: 0,
    conDeuda: 0,
    reforma: e.mes,
    marca: marcaDe(e),
  };

/** Lo que suma o resta hoy cada cosa. */
export function detalleDelElectorado(e: Estado): { nombre: string; puntos: number }[] {
  const c = config.electorado;
  const m = municipioDe(e);
  const h = electoradoDe(e);

  const gasto =
    -ajusteDeAreas(e.areas, e) / c.gasto.millonesPorPunto +
    m.removidos.length * c.gasto.porCargo +
    (m.secretarias === undefined ? 0 : c.gasto.porSecretarias);
  const concesiones = Object.keys(m.concesiones).length + (e.concesion ? 1 : 0);
  const quieto = e.mes - h.reforma >= c.reformas.mesesSinReforma;
  const reformas =
    Math.min(
      c.reformas.maximo,
      concesiones * c.reformas.porConcesion + (e.tramites === undefined ? 0 : c.reformas.porTramites),
    ) - (quieto ? c.reformas.sinReforma : 0);
  const meses = Math.max(c.cuentas.mesesMinimos, h.superavit + h.deficit);
  const cuentas =
    ((h.superavit - h.deficit) / meses) * c.cuentas.porSuperavit -
    (e.caja < 0 ? c.cuentas.enRojo : 0) -
    Math.min(c.cuentas.maximoPorDeuda, h.conDeuda * c.cuentas.porMesConDeuda);

  // Haber sostenido la tasa de las estaciones pesa un año.
  const sostenida = e.estacionesSostenidas;
  const porEstaciones =
    sostenida !== undefined && e.mes - sostenida < config.estaciones.mesesSinVolver ? config.estaciones.electorado : 0;

  return [
    { nombre: "Tasas", puntos: entre(rebajasDe(e) / c.tasas.millonesPorPunto, c.tasas.maximo) - porEstaciones },
    { nombre: "Gasto y cargos", puntos: entre(gasto, c.gasto.maximo) },
    { nombre: "Reformas", puntos: reformas },
    { nombre: "Cuentas", puntos: cuentas },
    { nombre: "Empleo y actividad", puntos: entre(actividad(e) * c.economia.porActividad, c.economia.maximo) },
  ].map((f) => ({ nombre: f.nombre, puntos: unDecimal(f.puntos) }));
}

/** Al cerrar un mes: anota cómo salió y acerca el indicador a lo que corresponde. */
export function cerrarElectorado(e: Estado): Electorado {
  const antes = electoradoDe(e);
  const r = e.resumen!;
  const marca = marcaDe(e);
  const deficit = r.ingresos < r.gastos + r.cuotas;
  const h: Electorado = {
    ...antes,
    superavit: antes.superavit + (deficit ? 0 : 1),
    deficit: antes.deficit + (deficit ? 1 : 0),
    conDeuda: antes.conDeuda + (e.cuotasDePrestamo > 0 ? 1 : 0),
    reforma: marca.some((n, i) => n > antes.marca[i] + 1e-6) ? e.mes : antes.reforma,
    marca,
  };
  const objetivo = detalleDelElectorado({ ...e, electorado: h }).reduce(
    (n, f) => n + f.puntos,
    config.electorado.inicial,
  );
  const paso = entre(objetivo - h.valor, config.electorado.pasoPorMes);
  return { ...h, valor: Math.round(Math.max(0, Math.min(100, h.valor + paso))) };
}

/** Puntos de voto que se pierden porque parte de tu electorado se queda en su casa. */
export function abstencion(e: Estado): number {
  const { completo, abstencionMaxima } = config.electorado;
  return unDecimal((Math.max(0, completo - electoradoDe(e).valor) / completo) * abstencionMaxima);
}
