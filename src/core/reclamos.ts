import { azar } from "./azar";
import { factorDePrecios } from "./caja";
import { config } from "./config";
import {
  GRAVEDADES,
  obras,
  plantillas,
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
  return Math.round(opcion.costo * recargo * factorDePrecios(mes));
}

export function empeorar(gravedad: Gravedad): Gravedad {
  return GRAVEDADES[Math.min(GRAVEDADES.indexOf(gravedad) + 1, GRAVEDADES.length - 1)];
}

/** Tipos de reclamo que ya no aparecen porque la obra troncal está terminada. */
export function tiposResueltos(enMarcha: ObraEnMarcha[]): string[] {
  return enMarcha
    .filter((o) => o.terminada)
    .flatMap((o) => obras.find((x) => x.id === o.obraId)!.resuelve);
}

export function generarReclamos(estado: Estado): Estado {
  let semilla = estado.azar;
  const sortear = (n: number) => {
    const [valor, siguiente] = azar(semilla);
    semilla = siguiente;
    return Math.floor(valor * n);
  };
  const { minimoPorMes, maximoPorMes } = config.reclamos;
  const cantidad = minimoPorMes + sortear(maximoPorMes - minimoPorMes + 1);
  const reclamos = [...estado.reclamos];
  let id = estado.proximoReclamo;

  // Los parches vencidos vuelven, además de los reclamos nuevos del mes.
  const vencidos = estado.pendientes.filter((p) => p.vuelveMes <= estado.mes);
  const pendientes = estado.pendientes.filter((p) => p.vuelveMes > estado.mes);
  for (const { plantillaId, barrio, gravedad } of vencidos) {
    reclamos.push({ id: id++, plantillaId, barrio, gravedad, volvio: true });
  }

  for (let i = 0; i < cantidad; i++) {
    // Sin repetir el mismo problema en el mismo barrio.
    const solucionados = tiposResueltos(estado.obras);
    const posibles = plantillas.filter((p) => !solucionados.includes(p.tipo));
    const libres = posibles.flatMap((p) =>
      estado.barrios
        .filter(
          (b) => ![...reclamos, ...pendientes].some((r) => r.plantillaId === p.id && r.barrio === b),
        )
        .map((barrio) => ({ plantillaId: p.id, barrio })),
    );
    if (libres.length === 0) break;
    reclamos.push({ id: id++, ...libres[sortear(libres.length)], gravedad: "nuevo" });
  }
  const novedades: Suceso[] = vencidos.map(({ plantillaId, barrio }) => ({
    tipo: "vuelta",
    texto: `Volvió: ${plantillas.find((p) => p.id === plantillaId)!.titulo} (${barrio}).`,
    detalle: barrio,
  }));
  return {
    ...estado,
    novedades: [...estado.novedades, ...novedades],
    azar: semilla,
    reclamos,
    proximoReclamo: id,
    pendientes,
    vueltas: estado.vueltas + vencidos.length,
  };
}

/** Cierre de mes: avanzan los arreglos y empeora lo que nadie atendió. */
export function avanzarReclamos(reclamos: Reclamo[]) {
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
      } else {
        aprobacion += r.arreglo.aprobacion;
        resueltos++;
        sucesos.push({ tipo: "arreglo", texto: `Terminó el arreglo: ${donde}.`, detalle: r.barrio });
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
  return { reclamos: quedan, aprobacion, resueltos, sucesos };
}
