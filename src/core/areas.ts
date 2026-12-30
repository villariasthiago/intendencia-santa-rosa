/** Gasto por área y rebajas de tasas. Los montos son de 2027; sus efectos, ficticios. Sin DOM. */
import areasJson from "../data/areas.json";
import tasasJson from "../data/tasas.json";
import { config } from "./config";
import { sortearCon } from "./reclamos";
import { plantillas, type Estado, type Proyecto, type Suceso } from "./tipos";

export interface Area {
  id: string;
  nombre: string;
  /** Lo que no es personal, por mes. */
  monto: number;
  /** Tipos de reclamo que aumentan si se recorta. */
  tipos: string[];
  /** Puntos de aprobación por mes por cada 100% de recorte. */
  aprobacion: number;
  /** Parte de las tasas que se deja de cobrar por cada 100% de recorte. */
  cobro: number;
  fija: boolean;
}

export interface Tasa {
  id: string;
  nombre: string;
  /** Lo que deja de entrar por mes con cada paso. */
  porMes: number;
  pasos: number;
  beneficia: string;
}

export const areas: Area[] = areasJson;
export const tasas: Tasa[] = tasasJson;

const redondo = (n: number) => Math.round(n * 1000) / 1000;
const acotarNivel = (n: number) =>
  redondo(Math.max(-config.areas.recorteMaximo, Math.min(config.areas.aumentoMaximo, n)));

export const nivelDe = (estado: Estado, id: string) => estado.areas?.[id] ?? 0;
export const pasosDe = (estado: Estado, id: string) => estado.rebajas?.[id]?.pasos ?? 0;

/** Cuánto más o menos se gasta por mes que en 2027, sin inflación. */
export const ajusteDeAreas = (niveles: Record<string, number> = {}) =>
  areas.reduce((suma, a) => suma + a.monto * (niveles[a.id] ?? 0), 0);

/** Cuánto deja de entrar por las rebajas, sin inflación ni actividad. */
export const costoDeRebajas = (pasos: Record<string, number>) =>
  tasas.reduce((suma, t) => suma + t.porMes * (pasos[t.id] ?? 0), 0);

/** Lo perdido por rebajas en un mes dado: parte vuelve por actividad y después baja la coparticipación. */
export function efectoDeRebajas(estado: Estado) {
  const r = config.rebajas;
  let tasasPerdidas = 0;
  let coparticipacion = 0;
  for (const t of tasas) {
    const rebaja = estado.rebajas?.[t.id];
    if (!rebaja) continue;
    const perdido = t.porMes * rebaja.pasos;
    const meses = estado.mes - rebaja.desde;
    tasasPerdidas += perdido * (meses >= r.mesesHastaLaActividad ? 1 - r.recupera : 1);
    if (meses >= r.mesesHastaLaCoparticipacion) coparticipacion += perdido * r.pierdeDeCoparticipacion;
  }
  return { tasas: tasasPerdidas, coparticipacion };
}

/** Qué parte de las tasas se deja de cobrar por recortar Rentas. */
export const faltaDeCobro = (estado: Estado) =>
  areas.reduce((suma, a) => suma + a.cobro * Math.max(0, -nivelDe(estado, a.id)), 0);

/** Lo que regiría si se aprobara el proyecto tal como está. */
export function proyectoVigente(estado: Estado): Proyecto {
  return {
    areas: Object.fromEntries(
      areas.filter((a) => !a.fija).map((a) => [a.id, estado.proyecto?.areas[a.id] ?? nivelDe(estado, a.id)]),
    ),
    tasas: Object.fromEntries(
      tasas.map((t) => [t.id, estado.proyecto?.tasas[t.id] ?? pasosDe(estado, t.id)]),
    ),
  };
}

export const hayRebajaEn = (estado: Estado, proyecto: Proyecto) =>
  tasas.some((t) => proyecto.tasas[t.id] > pasosDe(estado, t.id));

export function proyectarArea(estado: Estado, id: string, sentido: 1 | -1): Estado {
  const area = areas.find((a) => a.id === id);
  if (!area || area.fija) return estado;
  const proyecto = proyectoVigente(estado);
  proyecto.areas[id] = acotarNivel(proyecto.areas[id] + sentido * config.areas.paso);
  return { ...estado, proyecto };
}

export function proyectarTasa(estado: Estado, id: string, sentido: 1 | -1): Estado {
  const tasa = tasas.find((t) => t.id === id);
  if (!tasa) return estado;
  const proyecto = proyectoVigente(estado);
  proyecto.tasas[id] = Math.max(0, Math.min(tasa.pasos, proyecto.tasas[id] + sentido));
  return { ...estado, proyecto };
}

/** Cuánta plata se puede pasar de un área a otra sin cambiar el total. */
export function montoMovible(estado: Estado, de: string, a: string): number {
  const origen = areas.find((x) => x.id === de);
  const destino = areas.find((x) => x.id === a);
  if (!origen || !destino || origen === destino || origen.fija || destino.fija) return 0;
  const { paso, recorteMaximo, aumentoMaximo } = config.areas;
  const sale = origen.monto * Math.min(paso, nivelDe(estado, de) + recorteMaximo);
  const entra = destino.monto * (aumentoMaximo - nivelDe(estado, a));
  return Math.max(0, Math.min(sale, entra));
}

/** Reasignar sin cambiar el total lo decide el intendente (Presupuesto 2027, art. 6). */
export function moverPlata(estado: Estado, de: string, a: string): Estado {
  const monto = montoMovible(estado, de, a);
  if (monto <= 0.05) return estado;
  const deArea = areas.find((x) => x.id === de)!;
  const aArea = areas.find((x) => x.id === a)!;
  return {
    ...estado,
    proyecto: undefined,
    areas: {
      ...estado.areas,
      [de]: nivelDe(estado, de) - monto / deArea.monto,
      [a]: nivelDe(estado, a) + monto / aArea.monto,
    },
  };
}

/** En enero rige lo aprobado. Las rebajas nuevas suman aprobación una sola vez. */
export function aplicarProyecto(estado: Estado, proyecto: Proyecto, desde: number) {
  const rebajas = Object.fromEntries(
    tasas
      .filter((t) => proyecto.tasas[t.id] > 0)
      .map((t) => {
        const antes = estado.rebajas?.[t.id];
        const igual = antes && antes.pasos >= proyecto.tasas[t.id];
        return [t.id, { pasos: proyecto.tasas[t.id], desde: igual ? antes.desde : desde }];
      }),
  );
  const nuevo = costoDeRebajas(proyecto.tasas) - costoDeRebajas(
    Object.fromEntries(tasas.map((t) => [t.id, pasosDe(estado, t.id)])),
  );
  const aprobacion = Math.min(
    config.rebajas.aprobacionMaxima,
    Math.max(0, Math.round(nuevo / config.rebajas.pesosPorPuntoDeAprobacion)),
  );
  return { areas: proyecto.areas, rebajas, aprobacion };
}

/** Un reclamo más de los tipos de esta área, en un lugar que hoy no lo tenga. */
function reclamoDeMas(estado: Estado, area: Area): Estado {
  const libres = plantillas
    .filter((p) => area.tipos.includes(p.tipo) && !p.ajeno && !p.porTemporal && !p.porCalendario)
    .flatMap((p) => p.lugares.map((barrio) => ({ plantillaId: p.id, barrio })))
    .filter(
      (t) =>
        ![...estado.reclamos, ...estado.pendientes, ...estado.agenda].some(
          (r) => r.plantillaId === t.plantillaId && r.barrio === t.barrio,
        ),
    );
  if (libres.length === 0) return estado;
  const { sortear, semilla } = sortearCon(estado.azar);
  const elegido = libres[sortear(libres.length)];
  const suceso: Suceso = {
    tipo: "recorte",
    texto: `Por el recorte en ${area.nombre} hay un reclamo más (${elegido.barrio}).`,
    detalle: area.nombre,
  };
  return {
    ...estado,
    azar: semilla(),
    reclamos: [...estado.reclamos, { id: estado.proximoReclamo, ...elegido, gravedad: "nuevo" }],
    proximoReclamo: estado.proximoReclamo + 1,
    novedades: [...estado.novedades, suceso],
  };
}

/** Lo que hace cada área movida, al empezar el mes. */
export function efectosDeAreas(estado: Estado): Estado {
  if (!estado.areas) return estado;
  const { reclamoCadaDesgaste, alivioCadaRefuerzo } = config.areas;
  let e = estado;
  const desgaste = { ...estado.desgaste };
  for (const area of areas) {
    const nivel = nivelDe(estado, area.id);
    if (nivel === 0) continue;
    if (area.aprobacion) {
      // Sumar plata rinde la mitad de lo que cuesta recortarla.
      const clave = `${area.id}:aprobacion`;
      const total = (desgaste[clave] ?? 0) + area.aprobacion * (nivel < 0 ? nivel : nivel / 2);
      const puntos = Math.trunc(redondo(total));
      desgaste[clave] = redondo(total - puntos);
      e = { ...e, aprobacion: Math.max(0, Math.min(100, e.aprobacion + puntos)) };
    }
    if (area.tipos.length === 0) continue;
    const total = redondo((desgaste[area.id] ?? 0) - nivel);
    if (nivel < 0 && total >= reclamoCadaDesgaste) {
      // Cuanto más hondo el recorte, más reclamos en el mismo mes.
      let resta = total;
      for (; resta >= reclamoCadaDesgaste; resta = redondo(resta - reclamoCadaDesgaste)) {
        e = reclamoDeMas(e, area);
      }
      desgaste[area.id] = resta;
    } else if (nivel > 0 && total <= -alivioCadaRefuerzo) {
      desgaste[area.id] = redondo(total + alivioCadaRefuerzo);
      const sobra = e.agenda.find(
        (t) =>
          t.mes === undefined &&
          area.tipos.includes(plantillas.find((p) => p.id === t.plantillaId)!.tipo),
      );
      if (sobra) e = { ...e, agenda: e.agenda.filter((t) => t !== sobra) };
    } else desgaste[area.id] = total;
  }
  return { ...e, desgaste };
}
