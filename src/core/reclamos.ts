import { azar } from "./azar";
import { factorDePrecios } from "./caja";
import { config } from "./config";
import { GRAVEDADES, plantillas, type Estado, type Opcion, type Reclamo } from "./tipos";

export function plantillaDe(reclamo: Reclamo) {
  return plantillas.find((p) => p.id === reclamo.plantillaId)!;
}

/** El precio sube con la inflación y con la gravedad. */
export function costoDe(opcion: Opcion, reclamo: Reclamo, mes: number): number {
  const recargo = config.reclamos.recargo[reclamo.gravedad];
  return Math.round(opcion.costo * recargo * factorDePrecios(mes));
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

  for (let i = 0; i < cantidad; i++) {
    // Sin repetir el mismo problema en el mismo barrio.
    const libres = plantillas.flatMap((p) =>
      estado.barrios
        .filter((b) => !reclamos.some((r) => r.plantillaId === p.id && r.barrio === b))
        .map((barrio) => ({ plantillaId: p.id, barrio })),
    );
    if (libres.length === 0) break;
    reclamos.push({ id: id++, ...libres[sortear(libres.length)], gravedad: "nuevo" });
  }
  return { ...estado, azar: semilla, reclamos, proximoReclamo: id };
}

/** Cierre de mes: avanzan los arreglos y empeora lo que nadie atendió. */
export function avanzarReclamos(reclamos: Reclamo[]) {
  const quedan: Reclamo[] = [];
  const sucesos: string[] = [];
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
        sucesos.push(`Terminó el arreglo: ${donde}.`);
      }
      continue;
    }
    aprobacion -= config.reclamos.castigo[r.gravedad];
    const gravedad = GRAVEDADES[Math.min(GRAVEDADES.indexOf(r.gravedad) + 1, 2)];
    if (gravedad !== r.gravedad) {
      sucesos.push(
        gravedad === "protesta" ? `Protesta en la calle: ${donde}.` : `Empeoró: ${donde}.`,
      );
    }
    quedan.push({ ...r, gravedad });
  }
  return { reclamos: quedan, aprobacion, resueltos, sucesos };
}
