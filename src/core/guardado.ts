import { config } from "./config";
import { obras, partidos, plantillas, type Estado } from "./tipos";

const VERSION = 11;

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
      "mesesDeMantenimiento",
    ];
    if (!numeros.every((n) => Number.isFinite(estado[n]))) return;
    const listas = ["aliados", "pasados", "barrios", "reclamos", "agenda", "pendientes", "obras", "compromisos", "votadasEsteMes", "novedades"];
    if (!listas.every((n) => Array.isArray(estado[n])) || estado.barrios.length === 0) return;
    const banderas = [estado.prorrogado, estado.mantenimiento, estado.fondosProvinciales];
    if (!banderas.every((b) => typeof b === "boolean")) return;
    const concejalValido = (c: any) =>
      typeof c.id === "string" &&
      typeof c.nombre === "string" &&
      typeof c.interes === "string" &&
      partidos.some((p) => p.id === c.partido);
    if (!Array.isArray(estado.concejo) || estado.concejo.length !== config.bancas) return;
    if (!estado.concejo.every(concejalValido)) return;
    if (!estado.concejo.some((c: any) => c.id === estado.preside)) return;
    const conocidos = [...estado.reclamos, ...estado.pendientes, ...estado.agenda];
    if (!conocidos.every((r: any) => plantillas.some((p) => p.id === r.plantillaId))) return;
    const obraValida = (o: any) => {
      const obra = obras.find((x) => x.id === o.obraId);
      return !!obra && (obra.grande || obra.ciudad || estado.barrios.includes(o.barrio));
    };
    if (!estado.obras.every(obraValida)) return;
    const cuadraValida = (c: any) =>
      typeof c.id === "string" && typeof c.barrio === "string" && typeof c.lista === "boolean";
    if (estado.cuadras !== undefined && !(Array.isArray(estado.cuadras) && estado.cuadras.every(cuadraValida))) return;
    if (!estado.concejo.every((c: any) => Number.isFinite(estado.lealtades[c.id]))) return;
    const opcionales = [estado.mejoras, estado.pedidosDeTierra];
    if (!opcionales.every((n) => n === undefined || Array.isArray(n))) return;
    return estado as Estado;
  } catch {
    return;
  }
}
