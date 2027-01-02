/** Lo que se puede hacer con un reclamo: cada salida con su costo, su efecto y cómo aplicarla. Sin DOM. */
import { config } from "../core/config";
import { ayudarYReclamar, derivarReclamo, patearReclamo, rechazarReclamo, resolverReclamo } from "../core/juego";
import { ayudaDe, costoDe, esperaServicio, plantillaDe, puedeDerivar, puedePatear } from "../core/reclamos";
import type { Estado, Opcion, Reclamo, Resultado } from "../core/tipos";
import { meses } from "./dom";

export interface Decision {
  id: string;
  titulo: string;
  costo: number;
  aprobacion: number;
  /** Cuánto tarda y qué pasa después. */
  plazo: string;
  aplicar(): Resultado;
}

const URGENCIA = { protesta: 0, grave: 1, nuevo: 2 };

/** Los que faltan decidir, primero los más urgentes. */
export const porUrgencia = (reclamos: Reclamo[]) =>
  reclamos.filter((r) => !r.arreglo).sort((a, b) => URGENCIA[a.gravedad] - URGENCIA[b.gravedad] || a.id - b.id);

export const sinAyudar = `−${config.salidas.sinServicio} por mes`;
export const conLasDos = `${meses(config.mesesDeAyudaReclamando)} sin perder aprobación`;

function plazoDe(o: Opcion) {
  if (o.vuelveEn) return `Vuelve en ${meses(o.vuelveEn)}`;
  if (o.meses === 0) return "En el acto";
  return o.gestion ? `${meses(o.meses)}, puede fallar` : `En ${meses(o.meses)}`;
}

/** Arreglarlo, emparcharlo o reclamar. */
export function opcionesDe(e: Estado, r: Reclamo): Decision[] {
  const p = plantillaDe(r);
  const espera = esperaServicio(r);
  const lista: Decision[] = [];
  const sumar = (o: Opcion, id: string, titulo: string, plazo: string, control = false) =>
    lista.push({
      id,
      titulo,
      costo: costoDe(o, r, e.mes, control),
      aprobacion: o.aprobacion,
      plazo,
      aplicar: () => resolverReclamo(e, r.id, o.id, control),
    });
  for (const o of p.opciones) {
    if (o.id === "drenaje") {
      sumar(o, o.id, o.texto, `${plazoDe(o)}. Falla ${config.obrasMalas.probabilidad * 10} de 10`);
      sumar(o, "drenaje-control", "Drenaje con control de obra", `${plazoDe(o)}. No falla`, true);
    } else {
      sumar(o, o.id, o.texto, espera && o.gestion ? `${plazoDe(o)}. Sin ayuda, ${sinAyudar}` : plazoDe(o));
    }
  }
  if (espera) {
    const ayuda = ayudaDe(r);
    for (const o of p.opciones.filter((x) => x.gestion)) {
      lista.push({
        id: "las-dos",
        titulo: "Las dos: ayudar y reclamar",
        costo: costoDe(ayuda, r, e.mes) + costoDe(o, r, e.mes),
        aprobacion: ayuda.aprobacion + o.aprobacion,
        plazo: conLasDos,
        aplicar: () => ayudarYReclamar(e, r.id, "gestionar"),
      });
    }
  }
  return lista;
}

/** Decir que no: lo que se puede hacer sin arreglarlo. */
export function salidasDe(e: Estado, r: Reclamo): Decision[] {
  const { rechazar, patear, derivar } = config.salidas;
  const p = plantillaDe(r);
  const repite = p.porTemporal || p.porCalendario;
  const lista: Decision[] = [
    {
      id: "rechazar",
      titulo: "Rechazar",
      costo: 0,
      aprobacion: -rechazar[r.gravedad],
      plazo: `Gratis, −${rechazar[r.gravedad]} de aprobación${repite ? ". Puede repetirse" : " y no vuelve"}`,
      aplicar: () => rechazarReclamo(e, r.id),
    },
  ];
  if (puedePatear(r)) {
    const caro = Math.round((patear.recargo - 1) * 100);
    lista.push({
      id: "patear",
      titulo: "Patear",
      costo: 0,
      aprobacion: 0,
      plazo: `Vuelve en ${meses(patear.meses)}${r.gravedad === "protesta" ? "" : ", más grave"} y ${caro}% más caro. Una sola vez`,
      aplicar: () => patearReclamo(e, r.id),
    });
  }
  if (puedeDerivar(r)) {
    const sale = `En ${meses(derivar.meses)} sale ${derivar.exito * 10} de 10 veces`;
    lista.push({
      id: "derivar",
      titulo: "Derivar",
      costo: 0,
      aprobacion: -derivar.aprobacion,
      plazo: `A la Provincia: gratis, −${derivar.aprobacion}${esperaServicio(r) ? ` y ${sinAyudar}` : ""}. ${sale}`,
      aplicar: () => derivarReclamo(e, r.id),
    });
    if (esperaServicio(r)) {
      const ayuda = ayudaDe(r);
      lista.push({
        id: "derivar-y-ayudar",
        titulo: "Derivar y ayudar",
        costo: costoDe(ayuda, r, e.mes),
        aprobacion: ayuda.aprobacion - derivar.aprobacion,
        plazo: `A la Provincia, con ${conLasDos}. ${sale}`,
        aplicar: () => ayudarYReclamar(e, r.id, "derivar"),
      });
    }
  }
  return lista;
}
