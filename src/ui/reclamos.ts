/** Sección Reclamos: una ficha por reclamo y uno abierto a la vez. */
import { alcanza } from "../core/caja";
import { config } from "../core/config";
import { asfaltadasEn, deTierra, metaDe } from "../core/cuadras";
import {
  ayudarDeNuevo,
  ayudarYReclamar,
  derivarReclamo,
  patearReclamo,
  rechazarReclamo,
  resolverReclamo,
} from "../core/juego";
import { ayudaDe, costoDe, esperaServicio, plantillaDe, puedeDerivar, puedePatear } from "../core/reclamos";
import type { Estado, Opcion, Reclamo, Resultado } from "../core/tipos";
import type { Contexto } from "./contexto";
import { boton, crear, meses, plata } from "./dom";
import { icono } from "./iconos";
import { enMarcha, motivoDeVuelta, sinDecidir } from "./linea";
import { claveDeReclamo } from "./marcadores";
import { temaDe } from "./temas";

const GRAVEDAD = { nuevo: "Nuevo", grave: "Grave", protesta: "Protesta" };
const ORIGEN = {
  hecho: "Hecho informado",
  reclamo: "Reclamo vecinal",
  plan: "Obra anunciada",
  trabajo: "Trabajo municipal informado",
  opinion: "Postura de dos bloques del Concejo",
};

/** El que está abierto: el elegido en el mapa o en las fichas, o el primero. Solo entre los que faltan decidir. */
export function reclamoActual(e: Estado, elegido: string | undefined): Reclamo | undefined {
  const faltan = sinDecidir(e.reclamos);
  return faltan.find((r) => claveDeReclamo(r) === elegido) ?? faltan[0];
}

function ficha(r: Reclamo, actual: boolean, ctx: Contexto) {
  const tema = temaDe(plantillaDe(r).tipo);
  const b = boton("", () => ctx.elegirMarcador(claveDeReclamo(r), r.barrio), `ficha ${r.gravedad}`, `ficha:${r.id}`);
  b.style.setProperty("--color", tema.color);
  b.setAttribute("aria-pressed", String(actual));
  b.setAttribute("aria-label", `${plantillaDe(r).titulo}, ${r.barrio}: ${GRAVEDAD[r.gravedad]}`);
  b.append(icono(tema.dibujo, 26), crear("span", tema.corto));
  if (r.gravedad !== "nuevo") b.append(crear("small", GRAVEDAD[r.gravedad]));
  return b;
}

const conSigno = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(n)} aprobación`;

/** Un botón con lo que cuesta, lo que suma y lo que pasa después. */
function opcion(e: Estado, foco: string, texto: string, costo: number, aprobacion: number, plazo: string, hacer: () => void) {
  const b = boton("", hacer, "opcion", foco);
  const datos = crear("span", "", "cifras");
  datos.append(
    crear("b", plata(costo)),
    crear("b", conSigno(aprobacion), aprobacion < 0 ? "baja" : "sube"),
    crear("span", plazo),
  );
  b.append(crear("strong", texto), datos);
  if (!alcanza(e.caja, costo)) {
    b.disabled = true;
    b.append(crear("span", "No alcanza la caja.", "motivo"));
  }
  return b;
}

const sinAyudar = `−${config.salidas.sinServicio} por mes hasta que se resuelva`;
const conLasDos = `sin perder aprobación ${meses(config.mesesDeAyudaReclamando)}`;

function opciones(e: Estado, r: Reclamo, ctx: Contexto) {
  const lista = crear("div", "", "opciones-de-reclamo");
  const p = plantillaDe(r);
  const espera = esperaServicio(r);
  for (const o of p.opciones) {
    const plazo = espera && o.gestion ? `Solo reclamar: ${plazoDe(o).toLowerCase()}; ${sinAyudar}` : plazoDe(o);
    const sumar = (id: string, texto: string, control: boolean, detalle: string) =>
      lista.append(
        opcion(e, `opcion:${r.id}:${id}`, texto, costoDe(o, r, e.mes, control), o.aprobacion, detalle, () =>
          ctx.decidir(r, resolverReclamo(e, r.id, o.id, control)),
        ),
      );
    if (o.id !== "drenaje") {
      sumar(o.id, o.texto, false, plazo);
      continue;
    }
    sumar(o.id, o.texto, false, `${plazo}. Falla ${config.obrasMalas.probabilidad * 10} de cada 10`);
    sumar("drenaje-control", `${o.texto} con control de obra`, true, `${plazo}. No falla`);
  }
  if (espera) {
    const ayuda = ayudaDe(r);
    for (const o of p.opciones.filter((x) => x.gestion)) {
      lista.append(
        opcion(
          e,
          `opcion:${r.id}:las-dos`,
          `Las dos: ${ayuda.texto.toLowerCase()} y ${o.texto.toLowerCase()}`,
          costoDe(ayuda, r, e.mes) + costoDe(o, r, e.mes),
          ayuda.aprobacion + o.aprobacion,
          `${plazoDe(o)}; ${conLasDos}`,
          () => ctx.decidir(r, ayudarYReclamar(e, r.id, "gestionar")),
        ),
      );
    }
  }
  if (p.tipo === "calles de tierra" && deTierra[r.barrio]) {
    const b = boton("", () => ctx.asfaltar(r.barrio), "opcion", `opcion:${r.id}:cuadras`);
    b.append(
      crear("strong", "Elegir cuadras en el mapa"),
      crear("span", `Se cierra con ${metaDe(r.barrio)} cuadras asfaltadas (hay ${asfaltadasEn(e, r.barrio)}).`),
    );
    lista.append(b);
  }
  return lista;
}

/** Mientras contesta la Provincia: la ayuda puesta, o volver a ponerla. */
function ayudaMientras(e: Estado, r: Reclamo, ctx: Contexto) {
  if (r.ayuda) return crear("p", `Ayuda puesta: ${meses(r.ayuda)} más sin perder aprobación.`, "suave");
  const ayuda = ayudaDe(r);
  const caja = crear("div", "", "opciones-de-reclamo");
  caja.append(
    crear("p", `Sin ayuda: ${sinAyudar}.`, "aviso"),
    opcion(e, `opcion:${r.id}:ayudar`, ayuda.texto, costoDe(ayuda, r, e.mes), 0, conLasDos, () =>
      ctx.aplicar(ayudarDeNuevo(e, r.id)),
    ),
  );
  return caja;
}

function plazoDe(o: Opcion) {
  if (o.vuelveEn) return `Parche: vuelve en ${meses(o.vuelveEn)}`;
  if (o.meses === 0) return "En el acto";
  return `Tarda ${meses(o.meses)}${o.gestion ? ", puede fallar" : ""}`;
}

/** Lo que se puede hacer sin arreglarlo, cada salida con lo que pasa. */
function decirQueNo(e: Estado, r: Reclamo, ctx: Contexto) {
  const { rechazar, patear, derivar } = config.salidas;
  const caja = crear("section", "", "salidas");
  const fila = crear("div", "", "fila");
  const sumar = (nombre: string, consecuencia: string, hacer: () => Resultado) => {
    const b = boton("", () => ctx.decidir(r, hacer()), "salida", `salida:${r.id}:${nombre}`);
    b.append(crear("strong", nombre), crear("span", consecuencia));
    fila.append(b);
  };
  const p = plantillaDe(r);
  const repite = p.porTemporal || p.porCalendario;
  sumar(
    "Rechazar",
    `Gratis, −${rechazar[r.gravedad]} de aprobación${repite ? ". Puede repetirse" : " y no vuelve"}`,
    () => rechazarReclamo(e, r.id),
  );
  if (puedePatear(r)) {
    const caro = Math.round((patear.recargo - 1) * 100);
    sumar(
      "Patear",
      `Vuelve en ${meses(patear.meses)}${r.gravedad === "protesta" ? "" : ", más grave"} y ${caro}% más caro. Una sola vez`,
      () => patearReclamo(e, r.id),
    );
  }
  if (puedeDerivar(r)) {
    sumar(
      "Derivar",
      `A la Provincia: gratis, −${derivar.aprobacion}${esperaServicio(r) ? ` y ${sinAyudar}` : ""}. En ${meses(derivar.meses)} sale ${derivar.exito * 10} de 10 veces`,
      () => derivarReclamo(e, r.id),
    );
    if (esperaServicio(r)) {
      const ayuda = ayudaDe(r);
      sumar(
        "Derivar y ayudar",
        `${plata(costoDe(ayuda, r, e.mes))}, ${conSigno(ayuda.aprobacion - derivar.aprobacion)} y ${conLasDos}`,
        () => ayudarYReclamar(e, r.id, "derivar"),
      );
    }
  }
  const empeora = r.gravedad === "protesta" ? "" : " y empeora";
  caja.append(
    crear("h3", "Decir que no"),
    fila,
    crear("p", `Si no hacés nada: −${config.reclamos.castigo[r.gravedad]} de aprobación por mes${empeora}.`, "suave"),
  );
  return caja;
}

function tarjeta(e: Estado, r: Reclamo, ctx: Contexto) {
  const p = plantillaDe(r);
  const t = crear("article", "", `reclamo ${r.gravedad}`);
  t.dataset.reclamo = String(r.id);
  const donde = crear("p", "", "donde");
  if (ctx.mapa.barrios.includes(r.barrio) || ctx.mapa.zonas.includes(r.barrio)) {
    donde.append(boton(r.barrio, () => ctx.verMarcador(claveDeReclamo(r), r.barrio), "enlace", `ver:${r.id}`));
  } else {
    donde.append(`${r.barrio} (sin ubicación en el mapa)`);
  }
  donde.append(". Le toca a: ", crear("b", p.responsable), ".");
  t.append(crear("h2", p.titulo), donde);
  if (r.gravedad !== "nuevo") t.append(crear("p", GRAVEDAD[r.gravedad], "gravedad"));
  const motivo = motivoDeVuelta(e, r);
  if (motivo) t.append(crear("p", motivo, "estado"));
  if (r.malaObra) {
    t.append(crear("p", "Obra mala: el drenaje anterior falló. Rehacerlo cuesta la mitad.", "estado"));
  }
  t.append(crear("p", p.descripcion), crear("p", `${ORIGEN[p.base]} en ${p.anio}.`, "suave"));
  t.append(opciones(e, r, ctx), decirQueNo(e, r, ctx));
  return t;
}

/** Un reclamo ya resuelto, con lo que le falta. Se muestra en Obras. */
export function reclamoEnMarcha(e: Estado, r: Reclamo, ctx: Contexto) {
  const p = plantillaDe(r);
  const t = crear("article", "", "obra en-marcha reclamo-en-marcha");
  t.dataset.reclamo = String(r.id);
  const titulo = crear("h3", p.titulo);
  titulo.prepend(icono(temaDe(p.tipo).dibujo, 24));
  const donde = crear("p", "", "donde");
  if (ctx.mapa.barrios.includes(r.barrio) || ctx.mapa.zonas.includes(r.barrio)) {
    donde.append(boton(r.barrio, () => ctx.verMarcador(claveDeReclamo(r), r.barrio), "enlace", `ver:${r.id}`));
  } else {
    donde.append(`${r.barrio} (sin ubicación en el mapa)`);
  }
  const que = r.derivado && r.arreglo!.gestion ? "En la Provincia" : r.arreglo!.gestion ? "En gestión" : "En obra";
  t.append(titulo, donde, crear("p", `${que}: falta ${meses(r.arreglo!.mesesRestantes)}.`, "estado"));
  if (r.arreglo!.gestion && esperaServicio(r)) t.append(ayudaMientras(e, r, ctx));
  return t;
}

/** Lo que espera a la Provincia sin ayuda resta todos los meses: no puede quedar escondido. */
function avisoSinAyuda(e: Estado, ctx: Contexto) {
  const cuantos = enMarcha(e.reclamos).filter((r) => r.arreglo!.gestion && esperaServicio(r) && !r.ayuda).length;
  if (!cuantos) return [];
  const texto = cuantos === 1 ? "1 reclamo espera a la Provincia sin ayuda" : `${cuantos} reclamos esperan a la Provincia sin ayuda`;
  return [
    crear("p", `${texto}: −${config.salidas.sinServicio} por mes cada uno.`, "aviso"),
    boton("Ver en Obras", () => ctx.verEnMarcha(), "", "sin-ayuda"),
  ];
}

export function seccionDeReclamos(e: Estado, ctx: Contexto) {
  const seccion = crear("section", "", "reclamos");
  seccion.append(...avisoSinAyuda(e, ctx));
  const actual = reclamoActual(e, ctx.elegido);
  if (!actual) {
    const hay = e.reclamos.length > 0;
    const listo = crear("p", hay ? "Ya decidiste todo. Podés cerrar el mes." : "No hay reclamos este mes.", "listo");
    listo.role = "status";
    seccion.append(crear("h2", "Reclamos"), listo);
    return seccion;
  }
  const fichas = crear("div", "", "fichas");
  fichas.setAttribute("role", "group");
  fichas.setAttribute("aria-label", "Reclamos del mes");
  fichas.append(...sinDecidir(e.reclamos).map((r) => ficha(r, r === actual, ctx)));
  seccion.append(fichas);
  seccion.append(tarjeta(e, actual, ctx));
  return seccion;
}
