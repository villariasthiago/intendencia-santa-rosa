import { concejales, obras, partidos, plantillas, type Estado } from "./tipos";

const VERSION = 6;

export function serializar(estado: Estado): string {
  return JSON.stringify({ version: VERSION, estado });
}

/** Devuelve undefined si lo guardado está roto o es de otra versión del juego. */
export function deserializar(texto: string): Estado | undefined {
  try {
    const { version, estado } = JSON.parse(texto);
    if (version !== VERSION) return;
    const numeros = [
      "azar",
      "mes",
      "caja",
      "aprobacion",
      "mesesEnRojo",
      "subasDeTasas",
      "cuotasDePrestamo",
      "cuotaDePrestamo",
      "proximoReclamo",
      "reclamosResueltos",
      "vueltas",
    ];
    if (!numeros.every((n) => Number.isFinite(estado[n]))) return;
    const listas = ["barrios", "reclamos", "pendientes", "obras", "compromisos", "votadasEsteMes", "novedades"];
    if (!listas.every((n) => Array.isArray(estado[n])) || estado.barrios.length === 0) return;
    if (typeof estado.prorrogado !== "boolean") return;
    if (!partidos.some((p) => p.id === estado.partido)) return;
    const conocidos = [...estado.reclamos, ...estado.pendientes];
    if (!conocidos.every((r: any) => plantillas.some((p) => p.id === r.plantillaId))) return;
    const obraValida = (o: any) => {
      const obra = obras.find((x) => x.id === o.obraId);
      return !!obra && (obra.grande || estado.barrios.includes(o.barrio));
    };
    if (!estado.obras.every(obraValida)) return;
    if (!concejales.every((c) => Number.isFinite(estado.lealtades[c.id]))) return;
    return estado as Estado;
  } catch {
    return;
  }
}
