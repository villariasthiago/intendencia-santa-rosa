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
  type Opcion,
  type ObraEnMarcha,
  type Reclamo,
  type Suceso,
} from "./tipos";

export function plantillaDe(reclamo: Reclamo) {
  return plantillas.find((p) => p.id === reclamo.plantillaId)!;
}

/** El precio sube con la inflación y con la gravedad. */
export function costoDe(opcion: Opcion, reclamo: Reclamo, mes: number): number {
  const recargo = config.reclamos.recargo[reclamo.gravedad];
  const demora = reclamo.pateado ? config.salidas.patear.recargo : 1;
  return Math.round(opcion.costo * recargo * demora * factorDePrecios(mes));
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
  const heredadas = tarjetas(true).map((t, i, todas) => {
    const resto = todas.length - primeras;
    const mes = i < primeras ? 1 : 2 + Math.floor(((i - primeras) * (ultimo - 1)) / resto);
    return { ...t, mes };
  });
  return { agenda: [...heredadas, ...tarjetas(false)], azar: queda() };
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
  const tocan = estado.agenda.filter((t) => t.mes !== undefined && t.mes <= estado.mes);
  const libres = estado.agenda.filter((t) => t.mes === undefined);
  const nuevas = [...tocan, ...libres.slice(0, Math.max(0, cantidad - tocan.length))];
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
    agenda: estado.agenda.filter((t) => !nuevas.includes(t)),
    proximoReclamo: id,
    pendientes,
    vueltas: estado.vueltas + vencidos.length,
  };
}

const gratis = (r: Reclamo) => plantillaDe(r).opciones.filter((o) => o.costo === 0);

/** Una vez por reclamo, y no si la tarjeta ya deja estirarlo gratis (dar un cronograma). */
export const puedePatear = (r: Reclamo) =>
  !r.arreglo && !r.pateado && !gratis(r).some((o) => o.vuelveEn);

/** Solo lo que es de la Provincia, y no si la tarjeta ya deja reclamarle gratis. */
export function puedeDerivar(r: Reclamo): boolean {
  const { responsable, noDerivable } = plantillaDe(r);
  const ajeno = responsable.startsWith("Provincia") && !/municipio/i.test(responsable);
  return ajeno && !noDerivable && !r.arreglo && !r.derivado && !gratis(r).some((o) => o.gestion);
}

/** Si las obras hechas se llevan este reclamo. Nunca los que no son del municipio. */
export function loResuelveLaObra(plantillaId: string, enMarcha: ObraEnMarcha[]): boolean {
  const p = plantillas.find((x) => x.id === plantillaId)!;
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
export function avanzarReclamos(reclamos: Reclamo[], semilla = 0) {
  const sorteo = sortearCon(semilla);
  const quedan: Reclamo[] = [];
  const sucesos: Suceso[] = [];
  let aprobacion = 0;
  let resueltos = 0;

  for (const r of reclamos) {
    const donde = `${plantillaDe(r).titulo} (${r.barrio})`;
    if (r.arreglo) {
      const mesesRestantes = r.arreglo.mesesRestantes - 1;
      if (mesesRestantes > 0) {
        quedan.push({ ...r, arreglo: { ...r.arreglo, mesesRestantes } });
      } else if (
        r.arreglo.gestion &&
        sorteo.sortear(100) >=
          (r.derivado ? config.salidas.derivar.exito : config.reclamos.exitoDeGestion) * 100
      ) {
        quedan.push({ ...r, arreglo: undefined });
        sucesos.push({ tipo: "gestionFallida", texto: `No prosperó la gestión: ${donde}.`, detalle: r.barrio });
      } else {
        aprobacion += r.arreglo.aprobacion;
        resueltos++;
        sucesos.push({ tipo: "arreglo", texto: r.derivado ? `La Provincia resolvió: ${donde}.` : `Terminó el arreglo: ${donde}.`, detalle: r.barrio });
      }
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
  return { reclamos: quedan, aprobacion, resueltos, sucesos, azar: sorteo.semilla() };
}
