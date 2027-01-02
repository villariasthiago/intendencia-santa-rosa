/** Gasto por área y rebajas de tasas. Los montos son de 2027; sus efectos, ficticios. Sin DOM. */
import areasJson from "../data/areas.json";
import { config } from "./config";
import { desgasteDeEstructura, parteEnPie } from "./municipio";
import { baseDe, cobradoCon, costoDeRebajas, pasosDe, pasosPara, tasas, textoDeValor, valorDe } from "./economia";
import { sigueEnPie, sortearCon } from "./reclamos";
import { plantillas, type Estado, type Proyecto, type Suceso } from "./tipos";

export * from "./economia";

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

export const areas: Area[] = areasJson;

const redondo = (n: number) => Math.round(n * 1000) / 1000;
const acotarNivel = (n: number) =>
  redondo(Math.max(-config.areas.recorteMaximo, Math.min(config.areas.aumentoMaximo, n)));

export const nivelDe = (estado: Estado, id: string) => estado.areas?.[id] ?? 0;

/** Lo que gasta por mes cada área sin contar sueldos, en lo que sigue en pie. */
export const montoEnPie = (estado: Estado | undefined, a: Area) => a.monto * (estado ? parteEnPie(estado, a.id) : 1);

/** Cuánto más o menos se gasta por mes que en 2027, sin inflación. */
export const ajusteDeAreas = (niveles: Record<string, number> = {}, estado?: Estado) =>
  areas.reduce((suma, a) => suma + montoEnPie(estado, a) * (niveles[a.id] ?? 0), 0);

/** Qué parte de las tasas se deja de cobrar por recortar Rentas. */
export const faltaDeCobro = (estado: Estado) =>
  areas.reduce((suma, a) => suma + a.cobro * Math.max(0, -nivelEfectivo(estado, a.id)), 0);

/** El gasto del área, menos lo que rinde de menos por falta de conducción. */
const nivelEfectivo = (estado: Estado, id: string) =>
  Math.max(-1, nivelDe(estado, id) + desgasteDeEstructura(estado, id));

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
  tasas.some((t) => proyecto.tasas[t.id] > pasosDe(estado, t.id) + 1e-6);
export const haySubaEn = (estado: Estado, proyecto: Proyecto) =>
  tasas.some((t) => proyecto.tasas[t.id] < pasosDe(estado, t.id) - 1e-6);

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
  proyecto.tasas[id] = Math.max(0, Math.min(1 / tasa.paso, proyecto.tasas[id] + sentido));
  return { ...estado, proyecto };
}

/** Lleva una tasa al valor elegido: 1 es como hoy, 0 es sin cobrar. */
export function fijarTasa(estado: Estado, id: string, valor: number): Estado {
  const tasa = tasas.find((t) => t.id === id);
  if (!tasa || !Number.isFinite(valor)) return estado;
  const proyecto = proyectoVigente(estado);
  proyecto.tasas[id] = pasosPara(tasa, valor);
  return { ...estado, proyecto };
}

/** Puntos de aprobación que cuesta, al votarlas, subir tasas. */
export function castigoPorSubas(estado: Estado, proyecto: Proyecto): number {
  const { millonesPorPuntoDeSuba, castigoMaximoPorSuba } = config.tasas;
  const subido = tasas.reduce(
    (suma, t) => suma + t.porMes * Math.max(0, pasosDe(estado, t.id) - proyecto.tasas[t.id]),
    0,
  );
  return Math.min(castigoMaximoPorSuba, Math.ceil(subido / millonesPorPuntoDeSuba - 1e-6));
}

/** Cuánta plata se puede pasar de un área a otra sin cambiar el total. */
export function montoMovible(estado: Estado, de: string, a: string): number {
  const origen = areas.find((x) => x.id === de);
  const destino = areas.find((x) => x.id === a);
  if (!origen || !destino || origen === destino || origen.fija || destino.fija) return 0;
  const { paso, recorteMaximo, aumentoMaximo } = config.areas;
  const sale = montoEnPie(estado, origen) * Math.min(paso, nivelDe(estado, de) + recorteMaximo);
  const entra = montoEnPie(estado, destino) * (aumentoMaximo - nivelDe(estado, a));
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
      [de]: nivelDe(estado, de) - monto / montoEnPie(estado, deArea),
      [a]: nivelDe(estado, a) + monto / montoEnPie(estado, aArea),
    },
  };
}

/** La fecha desde la que corre cada cambio: al agrandarlo se promedia con la anterior. */
function desdeDe(antes: { pasos: number; desde: number } | undefined, pasos: number, desde: number) {
  if (!antes || antes.pasos * pasos <= 0) return desde;
  if (Math.abs(pasos) <= Math.abs(antes.pasos) + 1e-6) return antes.desde;
  return Math.round((antes.pasos * antes.desde + (pasos - antes.pasos) * desde) / pasos);
}

/** En enero rige lo aprobado. Las rebajas nuevas suman aprobación una sola vez. */
export function aplicarProyecto(estado: Estado, proyecto: Proyecto, desde: number) {
  const cambian = tasas.filter((t) => Math.abs(proyecto.tasas[t.id] - pasosDe(estado, t.id)) > 1e-6);
  const rebajas = Object.fromEntries(
    tasas
      .filter((t) => Math.abs(proyecto.tasas[t.id]) > 1e-6)
      .map((t) => {
        const pasos = proyecto.tasas[t.id];
        return [t.id, { pasos, desde: desdeDe(estado.rebajas?.[t.id], pasos, desde) }];
      }),
  );
  const nuevo = costoDeRebajas(proyecto.tasas) - costoDeRebajas(
    Object.fromEntries(tasas.map((t) => [t.id, pasosDe(estado, t.id)])),
  );
  const aprobacion = Math.min(
    config.rebajas.aprobacionMaxima,
    Math.max(0, Math.round(nuevo / config.rebajas.pesosPorPuntoDeAprobacion)),
  );
  const cambiosDeTasas = cambian.length
    ? [...(estado.cambiosDeTasas ?? []), desde]
    : estado.cambiosDeTasas;
  const sucesos: Suceso[] = cambian.map((t) => {
    const antes = valorDe(estado, t);
    const ahora = valorDe({ ...estado, rebajas }, t);
    const diferencia = Math.round(baseDe(t) * (cobradoCon(antes) - cobradoCon(ahora)));
    const quien = t.beneficia.toLowerCase();
    const a = `${t.nombre} pasa a ${textoDeValor(t, ahora)}: `;
    const texto =
      ahora < antes
        ? `${a}quedan $${diferencia} M más por mes en manos de ${quien}, que en unos meses pueden mover la actividad.`
        : diferencia > 0
          ? `${a}es tan alta que muchos dejan de pagar o cierran: entran $${diferencia} M menos por mes.`
          : `${a}salen $${-diferencia} M más por mes de manos de ${quien}, que van a gastar e invertir menos.`;
    return { tipo: "economia", texto, detalle: t.nombre };
  });
  return { areas: proyecto.areas, rebajas, aprobacion, cambiosDeTasas, sucesos };
}

/** Un reclamo más de los tipos de esta área, en un lugar que hoy no lo tenga. */
export function reclamoDeMas(estado: Estado, area: Area): Estado {
  const libres = plantillas
    // Cada barrio pide por sus calles de tierra una sola vez: un recorte no lo repite.
    .filter((p) => area.tipos.includes(p.tipo) && p.tipo !== "calles de tierra")
    .filter((p) => !p.ajeno && !p.porTemporal && !p.porCalendario)
    .flatMap((p) => p.lugares.map((barrio) => ({ plantillaId: p.id, barrio })))
    .filter(
      (t) =>
        ![...estado.reclamos, ...estado.pendientes, ...estado.agenda, ...(estado.mejoras ?? [])].some(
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
  if (!estado.areas && !estado.municipio) return estado;
  const { reclamoCadaDesgaste, alivioCadaRefuerzo } = config.areas;
  let e = estado;
  const desgaste = { ...estado.desgaste };
  for (const area of areas) {
    const nivel = redondo(nivelEfectivo(estado, area.id));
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
          sigueEnPie(e, t) &&
          area.tipos.includes(plantillas.find((p) => p.id === t.plantillaId)!.tipo),
      );
      if (sobra) e = { ...e, agenda: e.agenda.filter((t) => t !== sobra) };
    } else desgaste[area.id] = total;
  }
  return { ...e, desgaste };
}
