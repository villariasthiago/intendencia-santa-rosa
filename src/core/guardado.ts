import { concejales, obras, plantillas, type Estado } from "./tipos";

const VERSION = 1;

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
      "proximoReclamo",
      "reclamosResueltos",
    ];
    if (!numeros.every((n) => Number.isFinite(estado[n]))) return;
    const listas = ["barrios", "reclamos", "obras", "compromisos", "votadasEsteMes"];
    if (!listas.every((n) => Array.isArray(estado[n])) || estado.barrios.length === 0) return;
    if (!estado.reclamos.every((r: any) => plantillas.some((p) => p.id === r.plantillaId))) return;
    if (!estado.obras.every((o: any) => obras.some((x) => x.id === o.obraId))) return;
    if (!concejales.every((c) => Number.isFinite(estado.lealtades[c.id]))) return;
    return estado as Estado;
  } catch {
    return;
  }
}
