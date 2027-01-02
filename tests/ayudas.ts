import { alcanza } from "../src/core/caja";
import { armadoInicial, asumir, concejoDe } from "../src/core/campania";
import { config } from "../src/core/config";
import { asfaltar, cuadrasDe, cupoDeCuadras, deTierra } from "../src/core/cuadras";
import {
  ayudarDeNuevo,
  ayudarYReclamar,
  cerrarMes,
  iniciarObra,
  nuevaPartida,
  proponerOrdenanza,
  resolverReclamo,
} from "../src/core/juego";
import { costoDe, esperaServicio, plantillaDe } from "../src/core/reclamos";
import { obras, type Estado, type Gobierno, type Resultado } from "../src/core/tipos";

export const BARRIOS = ["Centro", "Norte", "Sur", "Este", "Oeste"];
/** Gobierno que sale de ganar con la lista inicial y `n` bancas; el resto son del PJ. */
export function gobiernoCon(n: number, armado = armadoInicial()): Gobierno {
  const concejo = concejoDe(armado, [
    { id: "alianza", bancas: n },
    { id: "pj", bancas: 12 - n },
  ]);
  return asumir(armado, concejo);
}

export const partida = (semilla = 1, gobierno = gobiernoCon(7)) =>
  nuevaPartida(BARRIOS, semilla, gobierno);

export function estadoDe(resultado: Resultado | { ok: false; motivo: string }): Estado {
  if (!resultado.ok) throw new Error(resultado.motivo);
  return resultado.estado;
}

export type Estrategia = (estado: Estado) => Estado;

/** Presenta el presupuesto sin suba cuando toca; si no sale, reintenta al mes siguiente. */
export function presentarPresupuesto(e: Estado): Estado {
  // Si el PJ no da quórum, se compele la asistencia.
  const r = proponerOrdenanza(e, { tipo: "presupuesto", suba: false }, true);
  return r.ok ? r.estado : e;
}

/** A la Provincia se le reclama sin dejar de ayudar: las dos cosas, y se renueva la ayuda. */
function asistir(estado: Estado): Estado {
  let e = estado;
  for (const r of estado.reclamos) {
    if (!esperaServicio(r)) continue;
    const resultado = r.arreglo ? ayudarDeNuevo(e, r.id) : ayudarYReclamar(e, r.id, "gestionar");
    if (resultado.ok) e = resultado.estado;
  }
  return e;
}

/** Pide todas las cuadras que entran en el mes. */
export function asfaltarTodo(e: Estado): Estado {
  const barrios = Object.keys(deTierra);
  const n = cuadrasDe(e).length;
  const pedido = Array.from({ length: cupoDeCuadras(e) }, (_, i) => ({
    id: `c${n + i}`,
    barrio: barrios[Math.floor((n + i) / 20) % barrios.length],
  }));
  const r = asfaltar(e, pedido);
  return r.ok ? r.estado : e;
}

export const noHacerNada: Estrategia = (e) => e;

/** Atiende primero lo más urgente, con la opción intermedia o la barata, cuidando la caja. */
export const prudente: Estrategia = (estado) => {
  let e = asistir(presentarPresupuesto(estado));
  const orden = { protesta: 0, grave: 1, nuevo: 2 };
  for (const r of [...e.reclamos].sort((a, b) => orden[a.gravedad] - orden[b.gravedad])) {
    if (r.arreglo) continue;
    const opciones = plantillaDe(r).opciones;
    const elegida = [opciones[1], opciones[0]].find((o) => e.caja - costoDe(o, r, e.mes) >= 0);
    if (elegida) e = estadoDe(resolverReclamo(e, r.id, elegida.id));
  }
  if (e.caja > 500) {
    const barrio = BARRIOS[e.mes % BARRIOS.length];
    const obra = obras.find((o) => !o.grande && iniciarObra(e, o.id, barrio).ok);
    if (obra) e = estadoDe(iniciarObra(e, obra.id, barrio));
  }
  return e;
};

/** Siempre lo más caro, mientras el descubierto lo permita. */
export const derrochona: Estrategia = (estado) => {
  let e = asistir(presentarPresupuesto(estado));
  for (const r of e.reclamos) {
    if (r.arreglo) continue;
    const caras = [...plantillaDe(r).opciones].reverse();
    const elegida = caras.find((o) => alcanza(e.caja, costoDe(o, r, e.mes)));
    if (elegida) e = estadoDe(resolverReclamo(e, r.id, elegida.id));
  }
  for (const obra of obras) {
    const resultado = iniciarObra(e, obra.id, BARRIOS[0]);
    if (resultado.ok) e = resultado.estado;
  }
  return asfaltarTodo(e);
};

function siempre(indice: 0 | -1): Estrategia {
  return (estado) => {
    let e = presentarPresupuesto(estado);
    for (const r of e.reclamos) {
      if (r.arreglo) continue;
      const opcion = plantillaDe(r).opciones.at(indice)!;
      if (alcanza(e.caja, costoDe(opcion, r, e.mes))) {
        e = estadoDe(resolverReclamo(e, r.id, opcion.id));
      }
    }
    return e;
  };
}

export const siempreBarata = siempre(0);
export const siempreCara = siempre(-1);

/** Primero lo urgente: de fondo si queda plata, parche si no. No hace obras. */
export const mixta: Estrategia = (estado) => {
  let e = asistir(presentarPresupuesto(estado));
  const orden = { protesta: 0, grave: 1, nuevo: 2 };
  for (const r of [...e.reclamos].sort((a, b) => orden[a.gravedad] - orden[b.gravedad])) {
    if (r.arreglo) continue;
    const [barata, deFondo] = plantillaDe(r).opciones;
    const opcion = e.caja >= costoDe(deFondo, r, e.mes) ? deFondo : barata;
    if (alcanza(e.caja, costoDe(opcion, r, e.mes))) {
      e = estadoDe(resolverReclamo(e, r.id, opcion.id));
    }
  }
  return e;
};

export const mixtaConObras: Estrategia = (estado) => {
  let e = mixta(estado);
  // Solo con resto de caja, y obras que llegan a terminarse dentro del mandato.
  if (e.caja > 400) {
    const barrio = BARRIOS[e.mes % BARRIOS.length];
    const obra = obras.find(
      (o) =>
        !o.grande &&
        e.mes + o.cuotas - 1 <= config.mesesDeMandato &&
        iniciarObra(e, o.id, barrio).ok,
    );
    if (obra) e = estadoDe(iniciarObra(e, obra.id, barrio));
  }
  return e;
};

export function jugar(estrategia: Estrategia, semilla: number, gobierno?: Gobierno): Estado {
  let e = partida(semilla, gobierno);
  while (!e.fin) e = estadoDe(cerrarMes(estrategia(e)));
  return e;
}
