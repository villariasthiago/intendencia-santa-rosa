/** Lo que se puede hacer con un reclamo: cada salida con su costo, su efecto y cómo aplicarla. Sin DOM. */
import { config } from "../core/config";
import { ayudarYReclamar, derivarReclamo, patearReclamo, rechazarReclamo, resolverReclamo } from "../core/juego";
import { ayudaDe, costoDe, esperaServicio, opcionesDelReclamo, plantillaDe, puedeDerivar, puedePatear } from "../core/reclamos";
import type { Estado, Opcion, Reclamo, Resultado } from "../core/tipos";
import { meses, plata } from "./dom";

export interface Decision {
  id: string;
  titulo: string;
  costo: number;
  aprobacion: number;
  /** Cuánto tarda y qué pasa después. */
  plazo: string;
  /** Va en el bloque "Pedírselo a la Provincia". */
  provincia?: boolean;
  aplicar(): Resultado;
}

const URGENCIA = { protesta: 0, grave: 1, nuevo: 2 };

/** Costo y efecto, como se leen en una opción. Sin efecto, no se dice. */
export function cifrasDe(costo: number, aprobacion: number) {
  return {
    costo: costo === 0 ? "Gratis" : plata(costo),
    aprobacion: aprobacion === 0 ? "" : `${aprobacion < 0 ? "−" : "+"}${Math.abs(aprobacion)} aprob.`,
  };
}

/** Los que faltan decidir, primero los más urgentes. */
export const porUrgencia = (reclamos: Reclamo[]) =>
  reclamos.filter((r) => !r.arreglo).sort((a, b) => URGENCIA[a.gravedad] - URGENCIA[b.gravedad] || a.id - b.id);

export const sinAyudar = `−${config.salidas.sinServicio} por mes`;
export const conLasDos = `Ayuda por ${meses(config.mesesDeAyudaReclamando)}`;

function plazoDe(o: Opcion) {
  if (o.vuelveEn) return `Vuelve en ${meses(o.vuelveEn)}`;
  if (o.meses === 0) return "En el acto";
  return o.gestion ? `${meses(o.meses)}, sale ${config.reclamos.exitoDeGestion * 10} de 10` : `En ${meses(o.meses)}`;
}

/** Si lo que se le pide a otro es a la Provincia. */
export const esDeLaProvincia = (r: Reclamo) => plantillaDe(r).responsable.startsWith("Provincia");

/** Arreglarlo, emparcharlo o pedírselo a otro. */
export function opcionesDe(e: Estado, r: Reclamo): Decision[] {
  const p = plantillaDe(r);
  const espera = esperaServicio(r);
  const lista: Decision[] = [];
  const provincial = esDeLaProvincia(r);
  const sumar = (o: Opcion, id: string, titulo: string, plazo: string, control = false) =>
    lista.push({
      provincia: provincial && o.gestion,
      id,
      titulo,
      costo: costoDe(o, r, e.mes, control),
      aprobacion: o.aprobacion,
      plazo,
      aplicar: () => resolverReclamo(e, r.id, o.id, control),
    });
  const estaciones = r.plantillaId === "estaciones";
  const plazosDeEstaciones: Record<string, string> = {
    bajar: "Va al proyecto. Se cierra si se aprueba",
    aceptar: `Compromiso: si no baja, −${config.estaciones.castigoPorIncumplir} de aprobación`,
    sostener: `No vuelve por ${meses(config.estaciones.mesesSinVolver)}. Baja tu electorado`,
  };
  for (const o of opcionesDelReclamo(r)) {
    if (o.id === "drenaje") {
      sumar(o, o.id, o.texto, `${plazoDe(o)}. Falla ${config.obrasMalas.probabilidad * 10} de 10`);
      sumar(o, "drenaje-control", "Drenaje con control de obra", `${plazoDe(o)}. No falla`, true);
    } else {
      // Con costo, es un proyecto; gratis, se deja su texto.
      const plazo = (estaciones && plazosDeEstaciones[o.id]) || plazoDe(o);
      sumar(o, o.id, provincial && o.gestion && o.costo > 0 ? "Presentar un proyecto" : o.texto, espera && o.gestion ? `${plazo}. Sin ayuda, ${sinAyudar}` : plazo);
    }
  }
  if (espera) {
    const ayuda = ayudaDe(r);
    for (const o of p.opciones.filter((x) => x.gestion)) {
      lista.push({
        id: "las-dos",
        titulo: o.costo > 0 ? "Proyecto y ayuda" : "Reclamo y ayuda",
        provincia: provincial,
        costo: costoDe(ayuda, r, e.mes) + costoDe(o, r, e.mes),
        aprobacion: ayuda.aprobacion + o.aprobacion,
        plazo: conLasDos,
        aplicar: () => ayudarYReclamar(e, r.id, "gestionar"),
      });
    }
  }
  if (puedeDerivar(r)) {
    const { derivar } = config.salidas;
    const odds = `${meses(derivar.meses)}, sale ${derivar.exito * 10} de 10`;
    lista.push({
      id: "derivar",
      titulo: "Mandar una nota",
      costo: 0,
      aprobacion: -derivar.aprobacion,
      plazo: `${odds}${espera ? `. Sin ayuda, ${sinAyudar}` : ""}`,
      provincia: true,
      aplicar: () => derivarReclamo(e, r.id),
    });
    if (espera) {
      const ayuda = ayudaDe(r);
      lista.push({
        id: "derivar-y-ayudar",
        titulo: "Nota y ayuda",
        costo: costoDe(ayuda, r, e.mes),
        aprobacion: ayuda.aprobacion - derivar.aprobacion,
        plazo: `${odds}. Con ayuda`,
        provincia: true,
        aplicar: () => ayudarYReclamar(e, r.id, "derivar"),
      });
    }
  }
  return lista;
}

/** Decir que no: lo que se puede hacer sin arreglarlo. */
export function salidasDe(e: Estado, r: Reclamo): Decision[] {
  const { rechazar, patear } = config.salidas;
  const p = plantillaDe(r);
  if (p.sinSalidas) return [];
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
  return lista;
}
