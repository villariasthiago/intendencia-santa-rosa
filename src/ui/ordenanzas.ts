/** La lista del Concejo: en qué grupo va cada ordenanza, qué es y cómo viene la votación. Sin DOM. */
import { prestamoDe } from "../core/caja";
import { cuentaDelVoto, votar, votosNecesarios, reglaDe } from "../core/concejo";
import { config } from "../core/config";
import { impedimentoDeOrdenanza } from "../core/juego";
import { buscarObra } from "../core/obras";
import { tocaPresupuesto } from "../core/presupuesto";
import { obras, type Concejal, type Estado, type Ordenanza } from "../core/tipos";

export const ORDENANZAS: Ordenanza[] = [
  { tipo: "presupuesto", suba: false },
  { tipo: "prestamo" },
  { tipo: "tramites" },
  { tipo: "concesionServicio", servicio: "emsu-residuos-e-higiene-emhsu" },
  { tipo: "concesionServicio", servicio: "emsu-transporte-urbano-emtu" },
  { tipo: "concesion" },
  { tipo: "secretarias" },
  ...obras.filter((o) => o.grande && !o.retirada).map((o) => ({ tipo: "obra", obraId: o.id }) as const),
];

export const GRUPOS = ["Plata", "Servicios y trámites", "Obras grandes"] as const;

export function grupoDe(o: Ordenanza): (typeof GRUPOS)[number] {
  if (o.tipo === "presupuesto" || o.tipo === "prestamo") return "Plata";
  return o.tipo === "obra" ? "Obras grandes" : "Servicios y trámites";
}

/** En una línea, qué es. */
export function explicacionDe(o: Ordenanza): string {
  if (o.tipo === "presupuesto") return "Cuánto gasta cada área y cuánto se cobra de tasas el año que viene.";
  if (o.tipo === "prestamo") return "Pedís plata hoy y la devolvés con intereses.";
  if (o.tipo === "tramites") return "Menos papeles y plazos fijos para abrir un comercio.";
  if (o.tipo === "concesionServicio") return "El servicio lo presta una empresa, por licitación.";
  if (o.tipo === "concesion") return "Privados ponen gastronomía en los parques y pagan un canon.";
  if (o.tipo === "secretarias") return "Desarrollo Social y Cultura, en una sola secretaría.";
  const obra = buscarObra(o.obraId)!;
  return `Termina con los reclamos de ${obra.resuelve.join(" y ")}. ${obra.cuotas} cuotas.`;
}

/** Cómo viene: si alcanza, cuántos votos faltan o por qué hoy no se trata. */
export function comoViene(e: Estado, o: Ordenanza): { texto: string; alcanza?: boolean } {
  if (impedimentoDeOrdenanza(e, o)) return { texto: porQueNo(e, o) };
  const { votos, aprobada, sinQuorum } = votar(e, o);
  if (sinQuorum) return { texto: "Sin quórum", alcanza: false };
  if (aprobada) return { texto: "Alcanza", alcanza: true };
  const faltan = Math.max(1, votosNecesarios(reglaDe(o, e)) - votos.filter((v) => v.aFavor).length);
  return { texto: faltan === 1 ? "Falta 1 voto" : `Faltan ${faltan} votos`, alcanza: false };
}

function porQueNo(e: Estado, o: Ordenanza): string {
  if (e.votadasEsteMes.some((c) => c.split(":")[0] === o.tipo && o.tipo === "presupuesto")) return "Ya se votó";
  if (o.tipo === "presupuesto") {
    if (e.presupuestoAprobado) return "Aprobado";
    if (!tocaPresupuesto(e)) return e.mes > config.mesesDeMandato - 12 ? "Ya no se presenta" : "Desde octubre";
  }
  if (o.tipo === "prestamo" && e.cuotasDePrestamo > 0) return "Lo estás pagando";
  if (o.tipo === "concesion" && e.concesion) return "Aprobada";
  if (o.tipo === "tramites" && e.tramites !== undefined) return "Aprobada";
  if (o.tipo === "obra") {
    const hecha = e.obras.find((x) => x.obraId === o.obraId);
    if (hecha) return hecha.terminada ? "Terminada" : "En marcha";
  }
  return "Hoy no se puede";
}

/** Lo que entra, la cuota y lo que se termina devolviendo. */
export function cuentaDelPrestamo(mes: number) {
  const { monto, cuota } = prestamoDe(mes);
  const { cuotas } = config.prestamo;
  return { monto, cuota, cuotas, total: cuota * cuotas };
}

const DE_QUE: Record<string, string> = {
  ambiente: "el ambiente",
  comercio: "el comercio",
  cuentas: "las cuentas",
  obras: "las obras",
  servicios: "los servicios",
};
const numero = (n: number) => Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 1 });
const termino = (n: number, que: string) => (n === 0 ? "" : ` ${n < 0 ? "−" : "+"} ${que} ${numero(n)}`);

/** "Lealtad 58 + tu aprobación 2,5 + le importa el comercio 15 = 75,5. Vota a favor desde 50." */
export function textoDelVoto(c: Concejal, e: Estado, o: Ordenanza): string {
  const v = cuentaDelVoto(c, e, o);
  if (v.comprometido) return "Vota a favor: le prometiste una obra a cambio.";
  const total = `${v.total < 0 ? "−" : ""}${numero(v.total)}`;
  const cuenta =
    `Lealtad ${numero(v.lealtad)}` +
    termino(v.aprobacion, "tu aprobación") +
    termino(v.interes, `le importa ${DE_QUE[c.interes] ?? c.interes}`) +
    ` = ${total}. Vota a favor desde ${v.necesita}.`;
  return v.aFavor ? cuenta : `${cuenta} Le faltan ${numero(v.necesita - v.total)}.`;
}
