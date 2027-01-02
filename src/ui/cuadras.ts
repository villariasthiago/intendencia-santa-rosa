/** Asfaltar cuadra por cuadra: la tarjeta en Obras y el panel para elegir en el mapa. */
import { alcanza } from "../core/caja";
import { config } from "../core/config";
import {
  asfaltadas,
  asfaltadasEn,
  asfaltar,
  costoDeCuadras,
  cuadrasDe,
  cupoDeCuadras,
  deTierra,
  metaDe,
} from "../core/cuadras";
import type { Estado } from "../core/tipos";
import type { Contexto } from "./contexto";
import { boton, crear, plata } from "./dom";
import { icono } from "./iconos";

export interface CuadraDelMapa {
  id: string;
  barrio: string;
}

let activa = false;
let nota = "";
/** Elegidas y sin confirmar: id y barrio. */
const elegidas = new Map<string, string>();

export const eligiendoCuadras = () => activa;
export function empezarAElegir() {
  activa = true;
}
export const cuadrasElegidas = () => new Set(elegidas.keys());

export function dejarDeElegir() {
  activa = false;
  nota = "";
  elegidas.clear();
}

/** Toque sobre una cuadra: la suma o la saca. */
export function tocarCuadra(e: Estado, { id, barrio }: CuadraDelMapa) {
  nota = "";
  if (elegidas.delete(id)) return;
  if (cuadrasDe(e).some((c) => c.id === id)) nota = "Esa cuadra ya está asfaltada o en obra.";
  else if (elegidas.size >= cupoDeCuadras(e)) nota = `Se pueden hacer hasta ${config.cuadras.porMes} cuadras por mes.`;
  else elegidas.set(id, barrio);
}

const AVISO_DE_DATOS =
  "Qué calle es de tierra sale de OpenStreetMap: no es un dato oficial. Las que no tienen el dato no se ofrecen.";
const cuantas = (n: number) => (n === 1 ? "1 cuadra" : `${n} cuadras`);

export function tarjetaDeCuadras(e: Estado, ctx: Contexto) {
  const t = crear("article", "", "obra cuadras");
  const titulo = crear("h3", "Asfaltar cuadra por cuadra");
  titulo.prepend(icono("pavimento", 24));
  const hechas = asfaltadas(e).length;
  const enObra = cuadrasDe(e).length - hechas;
  t.append(
    titulo,
    crear("p", `${plata(costoDeCuadras(1, e.mes))} por cuadra, hasta ${config.cuadras.porMes} por mes.`),
    crear("p", `Asfaltadas: ${hechas}.${enObra ? ` En obra: ${enObra}, listas al cerrar el mes.` : ""}`, "estado"),
    boton(
      "Elegir cuadras en el mapa",
      () => {
        empezarAElegir();
        if (ctx.barrio) ctx.mapa.elegirBarrio(ctx.barrio);
        else ctx.dibujar();
      },
      "principal",
      "cuadras:elegir",
    ),
    crear("p", AVISO_DE_DATOS, "nota"),
  );
  return t;
}

export function panelDeCuadras(e: Estado, ctx: Contexto) {
  const seccion = crear("section", "", "obras cuadras");
  const total = costoDeCuadras(elegidas.size, e.mes);
  const sinPlata = elegidas.size > 0 && !alcanza(e.caja, total);
  const confirmar = boton(
    elegidas.size ? `Confirmar: ${cuantas(elegidas.size)}, ${plata(total)}` : "Tocá cuadras en el mapa",
    () => {
      const r = asfaltar(e, [...elegidas].map(([id, barrio]) => ({ id, barrio })));
      if (r.ok) dejarDeElegir();
      ctx.aplicar(r);
    },
    "principal",
    "cuadras:confirmar",
  );
  confirmar.disabled = elegidas.size === 0 || sinPlata;
  seccion.append(
    crear("h2", "Asfaltar cuadras"),
    crear("p", `En naranja, las de tierra. Elegidas en verde: ${elegidas.size} de ${cupoDeCuadras(e)}.`),
    confirmar,
  );
  const aviso = sinPlata ? "No alcanza la caja." : nota;
  if (aviso) {
    const alerta = crear("p", aviso, "aviso");
    alerta.role = "status";
    seccion.append(alerta);
  }

  seccion.append(ctx.lugar);
  const barrio = ctx.barrio;
  if (barrio) {
    const total = deTierra[barrio] ?? 0;
    const texto = total
      ? `${barrio}: ${cuantas(total)} de tierra, ${asfaltadasEn(e, barrio)} asfaltadas. ` +
        `Con ${metaDe(barrio)} se cierran sus reclamos de calles de tierra.`
      : `${barrio} no tiene cuadras de tierra para asfaltar.`;
    seccion.append(crear("p", texto));
    const libre = ctx.mapa.cuadrasDe(barrio).find((c) => !elegidas.has(c.id) && !cuadrasDe(e).some((x) => x.id === c.id));
    // Para quien no puede tocar el mapa.
    if (libre) {
      seccion.append(
        boton(`Sumar una cuadra de ${barrio}`, () => {
          tocarCuadra(e, libre);
          ctx.dibujar();
        }, "", "cuadras:sumar"),
      );
    }
  }
  const volver = boton("Volver a Obras", () => {
    dejarDeElegir();
    ctx.dibujar();
  }, "secundario", "cuadras:volver");
  seccion.append(volver, crear("p", AVISO_DE_DATOS, "nota"));
  return seccion;
}
