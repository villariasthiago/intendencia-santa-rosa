import { azar } from "./azar";
import { factorDePrecios } from "./caja";
import { config } from "./config";
import {
  GRAVEDADES,
  obras,
  plantillas,
  type EnAgenda,
  type Estado,
  type Gravedad,
  type Mejora,
  type Opcion,
  type ObraEnMarcha,
  type Reclamo,
  type Suceso,
} from "./tipos";

// Se consulta miles de veces por partida: se busca por id en un índice.
const porId = new Map(plantillas.map((p) => [p.id, p]));
const plantilla = (id: string) => porId.get(id)!;

export function plantillaDe(reclamo: { plantillaId: string }) {
  return plantilla(reclamo.plantillaId);
}

/** El precio sube con la inflación y con la gravedad. */
export function costoDe(opcion: Opcion, reclamo: Reclamo, mes: number, control = false): number {
  const recargo = config.reclamos.recargo[reclamo.gravedad];
  const demora = reclamo.pateado ? config.salidas.patear.recargo : 1;
  const rehacer = reclamo.malaObra && opcion.id === "drenaje" ? config.obrasMalas.descuentoAlRehacer : 1;
  return Math.round(opcion.costo * recargo * demora * rehacer * (control ? config.obrasMalas.recargoDelControl : 1) * factorDePrecios(mes));
}

export function empeorar(gravedad: Gravedad): Gravedad {
  return GRAVEDADES[Math.min(GRAVEDADES.indexOf(gravedad) + 1, GRAVEDADES.length - 1)];
}

export function sortearCon(semilla: number) {
  let actual = semilla;
  const sortear = (n: number) => {
    const [valor, siguiente] = azar(actual);
    actual = siguiente;
    return Math.floor(valor * n);
  };
  return { sortear, semilla: () => actual };
}

function mezclar<T>(lista: T[], sortear: (n: number) => number): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = sortear(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

const esDeTierra = (plantillaId: string) => plantilla(plantillaId).tipo === "calles de tierra";

/** Agua, cloacas y servicios de la Provincia: se puede ayudar mientras se reclama, y no hacerlo cuesta. */
export function esperaServicio(r: { plantillaId: string }): boolean {
  const p = plantilla(r.plantillaId);
  return !!p.ajeno && ["agua", "cloacas", "servicios"].includes(p.tipo);
}

/** La ayuda inmediata de una tarjeta: su parche. */
export const ayudaDe = (r: Reclamo) => plantillaDe(r).opciones.find((o) => o.vuelveEn && !o.gestion)!;

/** Cada par problema y barrio sale una sola vez. Las heredadas se reparten en los primeros meses. */
export function armarAgenda(semilla: number): { agenda: EnAgenda[]; azar: number } {
  const { sortear, semilla: queda } = sortearCon(semilla);
  const { heredadosDelPrimerMes: primeras, ultimoMesDeHeredados: ultimo } = config.reclamos;
  const tarjetas = (heredado: boolean) =>
    mezclar(
      plantillas
        .filter((p) => !p.porTemporal && !p.porCalendario && !!p.heredado === heredado)
        .flatMap((p) => p.lugares.map((barrio) => ({ plantillaId: p.id, barrio }))),
      sortear,
    );
  const deCalle = tarjetas(true);
  const conMes = deCalle.filter((t) => !esDeTierra(t.plantillaId));
  const heredadas = conMes.map((t, i, todas) => {
    const resto = todas.length - primeras;
    const mes = i < primeras ? 1 : 2 + Math.floor(((i - primeras) * (ultimo - 1)) / resto);
    return { ...t, mes };
  });
  const sinMes = [...deCalle.filter((t) => esDeTierra(t.plantillaId)), ...tarjetas(false)];
  // Sorteo aparte, para no correr el de todo lo demás.
  const mezcladas = mezclar(sinMes, sortearCon(semilla ^ 0x5eed).sortear);
  return { agenda: [...heredadas, ...mezcladas], azar: queda() };
}

/** Una tarjeta de tierra ya no sale si el barrio pidió antes o se está asfaltando. */
export function sigueEnPie(estado: Estado, t: EnAgenda, pidieron = new Set(estado.pedidosDeTierra)): boolean {
  if (!esDeTierra(t.plantillaId)) return true;
  return !pidieron.has(t.barrio) && !(estado.cuadras ?? []).some((c) => c.barrio === t.barrio);
}

export function generarReclamos(estado: Estado): Estado {
  const { sortear, semilla } = sortearCon(estado.azar);
  const { minimoPorMes, maximoPorMes } = config.reclamos;
  const cantidad = minimoPorMes + sortear(maximoPorMes - minimoPorMes + 1);
  const reclamos = [...estado.reclamos];
  let id = estado.proximoReclamo;

  // Los parches vencidos vuelven, además de los reclamos nuevos del mes.
  const vencidos = estado.pendientes.filter((p) => p.vuelveMes <= estado.mes);
  const pendientes = estado.pendientes.filter((p) => p.vuelveMes > estado.mes);
  for (const { vuelveMes, ...vuelve } of vencidos) {
    reclamos.push({ id: id++, ...vuelve, volvio: true });
  }

  // Primero las heredadas que ya tocan; el resto del cupo sale de las demás.
  // De calles de tierra: una tarjeta por barrio, espaciadas, y ninguna donde ya se está asfaltando.
  const pidieron = new Set(
    estado.pedidosDeTierra ??
      [...estado.reclamos, ...estado.pendientes].filter((r) => esDeTierra(r.plantillaId)).map((r) => r.barrio),
  );
  const saleTodavia = (t: EnAgenda) => sigueEnPie(estado, t, pidieron);
  let puedeTierra =
    estado.mes - (estado.ultimoPedidoDeTierra ?? -Infinity) >= config.mesesEntrePedidosDeTierra;
  let ultimoPedidoDeTierra = estado.ultimoPedidoDeTierra;
  const agenda = estado.agenda;
  const tocan = agenda.filter((t) => t.mes !== undefined && t.mes <= estado.mes);
  const libres = agenda.filter((t) => t.mes === undefined);
  const nuevas: EnAgenda[] = [];
  const sumar = (t: EnAgenda) => {
    if (!saleTodavia(t)) return;
    if (esDeTierra(t.plantillaId)) {
      if (!puedeTierra) return;
      puedeTierra = false;
      ultimoPedidoDeTierra = estado.mes;
      pidieron.add(t.barrio);
    }
    nuevas.push(t);
  };
  tocan.forEach(sumar);
  for (const t of libres) {
    if (nuevas.length >= cantidad) break;
    sumar(t);
  }
  for (const { plantillaId, barrio } of nuevas) {
    reclamos.push({ id: id++, plantillaId, barrio, gravedad: "nuevo" });
  }
  const novedades: Suceso[] = vencidos.map(({ plantillaId, barrio }) => ({
    tipo: "vuelta",
    texto: `Volvió: ${plantillas.find((p) => p.id === plantillaId)!.titulo} (${barrio}).`,
    detalle: barrio,
  }));
  return {
    ...estado,
    novedades: [...estado.novedades, ...novedades],
    azar: semilla(),
    reclamos,
    agenda: agenda.filter((t) => !nuevas.includes(t)),
    pedidosDeTierra: [...pidieron],
    ...(ultimoPedidoDeTierra !== undefined && { ultimoPedidoDeTierra }),
    proximoReclamo: id,
    pendientes,
    vueltas: estado.vueltas + vencidos.length,
  };
}

/** Las opciones que se ofrecen hoy: al volver de la mesa, las estaciones traen un pedido. */
export function opcionesDelReclamo(r: Reclamo) {
  const todas = plantillaDe(r).opciones;
  if (r.plantillaId !== "estaciones") return todas;
  const fuera = r.pedido ? ["bajar", "mesa"] : ["aceptar"];
  return todas.filter((o) => !fuera.includes(o.id));
}

const gratis = (r: Reclamo) => plantillaDe(r).opciones.filter((o) => o.costo === 0);

/** Una vez por reclamo, y no si la tarjeta ya deja estirarlo gratis (dar un cronograma). */
export const puedePatear = (r: Reclamo) =>
  !r.arreglo && !r.pateado && !plantillaDe(r).sinSalidas && !gratis(r).some((o) => o.vuelveEn);

/** Solo lo que es de la Provincia, y no si la tarjeta ya deja reclamarle gratis. */
export function puedeDerivar(r: Reclamo): boolean {
  const { responsable, noDerivable } = plantillaDe(r);
  const ajeno = responsable.startsWith("Provincia") && !/municipio/i.test(responsable);
  return ajeno && !noDerivable && !r.arreglo && !r.derivado && !gratis(r).some((o) => o.gestion);
}

/** Si las obras hechas se llevan este reclamo. Nunca los que no son del municipio. */
export function loResuelveLaObra(plantillaId: string, enMarcha: ObraEnMarcha[]): boolean {
  if (enMarcha.length === 0) return false;
  const p = plantilla(plantillaId);
  if (p.ajeno) return false;
  return enMarcha.some((o) => {
    const obra = obras.find((x) => x.id === o.obraId)!;
    const alTerminar =
      o.terminada && (obra.resuelve.includes(p.tipo) || obra.plantillas?.includes(p.id));
    const porEtapa = obra.etapas?.some(
      (e) => o.cuotasPagadas >= e.cuota && e.plantillas.includes(p.id),
    );
    return !!alTerminar || !!porEtapa;
  });
}

/** Cierre de mes: avanzan los arreglos y empeora lo que nadie atendió. */
export function avanzarReclamos(reclamos: Reclamo[], semilla = 0, mes = 0) {
  const sorteo = sortearCon(semilla);
  const quedan: Reclamo[] = [];
  const sucesos: Suceso[] = [];
  let aprobacion = 0;
  let resueltos = 0;
  const mejoras: Mejora[] = [];

  for (const r of reclamos) {
    const donde = `${plantillaDe(r).titulo} (${r.barrio})`;
    const conAyuda = (r.ayuda ?? 0) > 0;
    const ayuda = conAyuda ? r.ayuda! - 1 : r.ayuda;
    // Se cierra o se reabre según lo que pase con la tasa.
    if (r.arreglo?.vence !== undefined) {
      quedan.push(r);
      continue;
    }
    if (r.arreglo) {
      // Mientras se reclama sin ayudar, la gente sigue sin el servicio.
      if (r.arreglo.gestion && esperaServicio(r) && !conAyuda) aprobacion -= config.salidas.sinServicio;
      const mesesRestantes = r.arreglo.mesesRestantes - 1;
      if (mesesRestantes > 0) {
        quedan.push({ ...r, ...(ayuda !== undefined && { ayuda }), arreglo: { ...r.arreglo, mesesRestantes } });
      } else if (
        r.arreglo.gestion &&
        sorteo.sortear(100) >=
          (r.derivado ? config.salidas.derivar.exito : config.reclamos.exitoDeGestion) * 100
      ) {
        quedan.push({ ...r, ...(ayuda !== undefined && { ayuda }), arreglo: undefined });
        sucesos.push({ tipo: "gestionFallida", texto: `No prosperó la gestión: ${donde}.`, detalle: r.barrio });
      } else {
        aprobacion += r.arreglo.aprobacion;
        resueltos++;
        const opcion = r.arreglo.opcion ?? (r.derivado ? "derivar" : undefined);
        if (opcion) mejoras.push({ plantillaId: r.plantillaId, barrio: r.barrio, opcion, mes });
        sucesos.push({ tipo: "arreglo", texto: r.derivado ? `La Provincia resolvió: ${donde}.` : `Terminó el arreglo: ${donde}.`, detalle: r.barrio });
      }
      continue;
    }
    // Con la ayuda todavía puesta no molesta ni empeora.
    if (conAyuda) {
      quedan.push({ ...r, ayuda });
      continue;
    }
    aprobacion -= config.reclamos.castigo[r.gravedad];
    const gravedad = empeorar(r.gravedad);
    if (gravedad !== r.gravedad) {
      sucesos.push(
        gravedad === "protesta"
          ? { tipo: "protesta", texto: `Protesta en la calle: ${donde}.`, detalle: r.barrio }
          : { tipo: "empeoro", texto: `Empeoró: ${donde}.`, detalle: r.barrio },
      );
    }
    quedan.push({ ...r, gravedad });
  }
  return { reclamos: quedan, aprobacion, resueltos, sucesos, mejoras, azar: sorteo.semilla() };
}
