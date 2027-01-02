/** Reclamos: en el celular, una lista y una pantalla por reclamo; en compu, fichas y uno abierto. */
import { alcanza } from "../core/caja";
import { asfaltadasEn, deTierra, metaDe } from "../core/cuadras";
import { config } from "../core/config";
import { ayudarDeNuevo } from "../core/juego";
import { ayudaDe, costoDe, esperaServicio, plantillaDe } from "../core/reclamos";
import type { Estado, Reclamo } from "../core/tipos";
import type { Contexto } from "./contexto";
import { cifrasDe, conLasDos, esDeLaProvincia, opcionesDe, porUrgencia, salidasDe, sinAyudar, type Decision } from "./decisiones";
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

/** Lo marcado y sin confirmar. */
let marcada: { reclamo: number; id: string } | undefined;
/** El menú "Decir que no" abierto, en el celular. */
let menuDeSalidas: number | undefined;

export function soltarDecision() {
  marcada = undefined;
  menuDeSalidas = undefined;
}
export const menuAbierto = () => menuDeSalidas !== undefined;
export const cerrarMenuDeSalidas = () => (menuDeSalidas = undefined);

/** El que está abierto: el elegido en el mapa o en las fichas, o el primero. Solo entre los que faltan decidir. */
export function reclamoActual(e: Estado, elegido: string | undefined): Reclamo | undefined {
  const faltan = sinDecidir(e.reclamos);
  return faltan.find((r) => claveDeReclamo(r) === elegido) ?? faltan[0];
}

function ficha(r: Reclamo, actual: boolean, ctx: Contexto) {
  const tema = temaDe(plantillaDe(r).tipo);
  const b = boton("", () => {
    soltarDecision();
    ctx.elegirMarcador(claveDeReclamo(r), r.barrio);
  }, `ficha ${r.gravedad}`, `ficha:${r.id}`);
  b.style.setProperty("--color", tema.color);
  b.setAttribute("aria-pressed", String(actual));
  b.setAttribute("aria-label", `${plantillaDe(r).titulo}, ${r.barrio}: ${GRAVEDAD[r.gravedad]}`);
  b.append(icono(tema.dibujo, 26), crear("span", tema.corto));
  if (r.gravedad !== "nuevo") b.append(crear("small", GRAVEDAD[r.gravedad]));
  return b;
}


/** Un botón con lo que cuesta, lo que suma y lo que pasa después. */
function opcion(e: Estado, foco: string, texto: string, costo: number, aprobacion: number, plazo: string, hacer: () => void) {
  const b = boton("", hacer, "opcion", foco);
  const datos = crear("span", "", "cifras");
  const cifras = cifrasDe(costo, aprobacion);
  datos.append(crear("b", cifras.costo));
  if (cifras.aprobacion) datos.append(crear("b", cifras.aprobacion, aprobacion < 0 ? "baja" : "sube"));
  datos.append(crear("span", plazo));
  b.append(crear("strong", texto), datos);
  if (!alcanza(e.caja, costo)) {
    b.disabled = true;
    b.append(crear("span", "No alcanza la caja.", "motivo"));
  }
  return b;
}

const estaMarcada = (r: Reclamo, d: Decision) => marcada?.reclamo === r.id && marcada.id === d.id;
const decisionMarcada = (e: Estado, r: Reclamo) =>
  [...opcionesDe(e, r), ...salidasDe(e, r)].find((d) => estaMarcada(r, d));

function marcar(r: Reclamo, d: Decision, ctx: Contexto) {
  marcada = { reclamo: r.id, id: d.id };
  menuDeSalidas = undefined;
  ctx.dibujar();
}

function opciones(e: Estado, r: Reclamo, ctx: Contexto) {
  const lista = crear("div", "", "opciones-de-reclamo");
  const botonDeOpcion = (d: Decision) => {
    const b = opcion(e, `opcion:${r.id}:${d.id}`, d.titulo, d.costo, d.aprobacion, d.plazo, () => marcar(r, d, ctx));
    b.setAttribute("aria-pressed", String(estaMarcada(r, d)));
    return b;
  };
  const todas = opcionesDe(e, r);
  lista.append(...todas.filter((d) => !d.provincia).map(botonDeOpcion));
  const pedidos = todas.filter((d) => d.provincia);
  if (pedidos.length) {
    const bloque = crear("div", "", "provincia");
    bloque.setAttribute("role", "group");
    bloque.setAttribute("aria-label", "Pedírselo a la Provincia");
    bloque.append(crear("h3", "Pedírselo a la Provincia"), ...pedidos.map(botonDeOpcion));
    lista.append(bloque);
  }
  if (plantillaDe(r).tipo === "calles de tierra" && deTierra[r.barrio]) {
    const b = boton("", () => ctx.asfaltar(r.barrio), "opcion", `opcion:${r.id}:cuadras`);
    b.append(
      crear("strong", "Elegir cuadras en el mapa"),
      crear("span", `Se cierra con ${metaDe(r.barrio)} cuadras (hay ${asfaltadasEn(e, r.barrio)}).`, "cifras"),
    );
    lista.append(b);
  }
  return lista;
}

/** Botón fijo: nada se gasta hasta tocarlo. */
export function confirmar(e: Estado, r: Reclamo, ctx: Contexto) {
  const d = decisionMarcada(e, r);
  const b = boton(
    d ? `Confirmar: ${d.titulo.toLowerCase()}` : "Elegí una opción",
    () => {
      if (!d) return;
      soltarDecision();
      ctx.decidir(r, d.aplicar());
      // Bajar la tasa se termina en Presupuesto.
      if (d.id === "bajar") ctx.verTasa("combustibles");
    },
    "principal confirmar",
    `confirmar:${r.id}`,
  );
  if (d) {
    const salida = salidasDe(e, r).some((x) => x.id === d.id);
    b.append(crear("span", salida ? d.plazo : `Te quedan ${plata(Math.round(e.caja - d.costo))}`));
    b.disabled = !alcanza(e.caja, d.costo);
  } else b.disabled = true;
  return b;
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

function donde(r: Reclamo, ctx: Contexto) {
  const p = crear("p", "", "donde");
  const ubicado = ubicadoEnElMapa(r, ctx);
  p.append(ubicado ? r.barrio : `${r.barrio} (sin ubicación en el mapa)`, ". Le toca a: ", crear("b", plantillaDe(r).responsable), ".");
  // En el celular, "Ver en el mapa" va en la fila de volver.
  if (ubicado && !ctx.celu) p.append(" ", botonDeMapa(r, ctx));
  return p;
}

const ubicadoEnElMapa = (r: Reclamo, ctx: Contexto) =>
  ctx.mapa.barrios.includes(r.barrio) || ctx.mapa.zonas.includes(r.barrio);

const botonDeMapa = (r: Reclamo, ctx: Contexto) =>
  boton("Ver en el mapa", () => ctx.verMarcador(claveDeReclamo(r), r.barrio), "enlace", `ver:${r.id}`);

/** Los accesos de arriba de la pantalla de un reclamo, en el celular. */
export function accesosDeReclamo(r: Reclamo, ctx: Contexto) {
  const que = boton("Decir que no…", () => {
    menuDeSalidas = r.id;
    ctx.dibujar();
  }, "que-no", "decir-que-no");
  return [...(ubicadoEnElMapa(r, ctx) ? [botonDeMapa(r, ctx)] : []), ...(plantillaDe(r).sinSalidas ? [] : [que])];
}

/** Decir que no: en compu, a la vista; en el celular, en un menú. */
function salidas(e: Estado, r: Reclamo, ctx: Contexto) {
  const caja = crear("section", "", "salidas");
  const fila = crear("div", "", "fila");
  for (const d of salidasDe(e, r)) {
    const b = boton("", () => marcar(r, d, ctx), "salida", `salida:${r.id}:${d.titulo}`);
    b.append(crear("strong", d.titulo), crear("span", d.plazo));
    b.setAttribute("aria-pressed", String(estaMarcada(r, d)));
    if (!alcanza(e.caja, d.costo)) b.disabled = true;
    fila.append(b);
  }
  caja.append(crear("h3", "Decir que no"), fila);
  return caja;
}

/** La hoja que sube con Rechazar y Patear. */
export function menuDeDecirQueNo(e: Estado, ctx: Contexto) {
  const r = e.reclamos.find((x) => x.id === menuDeSalidas && !x.arreglo);
  if (!r) return;
  const fondo = crear("div", "", "menu-de-salidas");
  const hoja = salidas(e, r, ctx);
  hoja.append(boton("Volver a las opciones", () => {
    menuDeSalidas = undefined;
    ctx.dibujar();
  }, "secundario", "salidas:volver"));
  fondo.append(hoja);
  return fondo;
}

function tarjeta(e: Estado, r: Reclamo, ctx: Contexto) {
  const p = plantillaDe(r);
  const t = crear("article", "", `reclamo ${r.gravedad}`);
  t.dataset.reclamo = String(r.id);
  t.append(crear("h2", p.titulo), donde(r, ctx));
  const motivo = motivoDeVuelta(e, r);
  if (r.malaObra) {
    t.append(crear("p", "Obra mala: falló el drenaje. Rehacerlo cuesta la mitad.", "estado"));
  } else if (r.pedido) {
    t.append(crear("p", `La mesa pide bajarla a ${config.estaciones.pedido.toLocaleString("es-AR")} %.`, "estado"));
  } else if (motivo) t.append(crear("p", motivo, "estado"));
  const empeora = r.gravedad === "protesta" ? "" : " y empeora";
  const siNo = crear("p", "", "suave si-no");
  if (r.gravedad !== "nuevo") siNo.append(crear("b", `${GRAVEDAD[r.gravedad]}. `, "gravedad"));
  siNo.append(`Si no hacés nada: −${config.reclamos.castigo[r.gravedad]} por mes${empeora}.`);
  t.append(crear("p", p.descripcion, "descripcion"), siNo, opciones(e, r, ctx));
  const porque = p.porque ? crear("p", `${p.porque} (${p.fuente})`, "por-que") : undefined;
  // En compu va a la vista; en el celular no entra, así que queda a un toque.
  if (porque && !ctx.celu) t.insertBefore(porque, t.querySelector(".si-no"));
  const datos = crear("details", "", "mas-datos");
  const tituloDeDatos = !porque || !ctx.celu
    ? "Más datos"
    : esDeLaProvincia(r) ? "Por qué es de la Provincia y más" : "Por qué no depende solo de vos y más";
  const titulo = crear("summary", tituloDeDatos);
  titulo.dataset.foco = `datos:${r.id}`;
  datos.append(titulo, ...(porque && ctx.celu ? [porque] : []));
  datos.append(crear("p", p.descripcion, "solo-baja"), crear("p", `${ORIGEN[p.base]} en ${p.anio}.`, "suave"));
  t.append(datos);
  if (!ctx.celu) t.append(...(p.sinSalidas ? [] : [salidas(e, r, ctx)]), confirmar(e, r, ctx));
  return t;
}

/** En el celular: ícono, título, dónde, a quién le toca y si apura. */
function lista(e: Estado, ctx: Contexto) {
  const caja = crear("div", "", "lista-de-reclamos");
  for (const r of porUrgencia(e.reclamos)) {
    const p = plantillaDe(r);
    const tema = temaDe(p.tipo);
    const b = boton("", () => ctx.abrirReclamo(r), `fila-de-reclamo ${r.gravedad}`, `ficha:${r.id}`);
    b.style.setProperty("--color", tema.color);
    const dibujo = crear("span", "", "dibujo");
    dibujo.append(icono(tema.dibujo, 24));
    const texto = crear("span", "", "texto");
    texto.append(crear("strong", p.titulo), crear("span", `${r.barrio}. ${p.responsable}`));
    b.append(dibujo, texto);
    if (r.gravedad !== "nuevo") b.append(crear("small", GRAVEDAD[r.gravedad]));
    caja.append(b);
  }
  return caja;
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
  const que = r.derivado && r.arreglo!.gestion ? "Nota en la Provincia" : r.arreglo!.gestion ? "En gestión" : "En obra";
  const estado =
    r.arreglo!.vence === undefined
      ? `${que}: falta ${meses(r.arreglo!.mesesRestantes)}.`
      : "Espera el presupuesto: se cierra si la tasa baja.";
  t.append(titulo, donde, crear("p", estado, "estado"));
  if (r.arreglo!.gestion && esperaServicio(r)) t.append(ayudaMientras(e, r, ctx));
  return t;
}

/** Lo que espera a la Provincia sin ayuda resta todos los meses: no puede quedar escondido. */
function avisoSinAyuda(e: Estado, ctx: Contexto) {
  const cuantos = enMarcha(e.reclamos).filter((r) => r.arreglo!.gestion && esperaServicio(r) && !r.ayuda).length;
  if (!cuantos) return [];
  const cada = cuantos === 1 ? "" : " cada uno";
  const aviso = crear("p", `${cuantos === 1 ? "1 espera" : `${cuantos} esperan`} a la Provincia sin ayuda: −${config.salidas.sinServicio} por mes${cada}. `, "aviso corto");
  aviso.append(boton("Ver en Obras", () => ctx.verEnMarcha(), "enlace", "sin-ayuda"));
  return [aviso];
}

export function seccionDeReclamos(e: Estado, ctx: Contexto) {
  const seccion = crear("section", "", "reclamos");
  const faltan = sinDecidir(e.reclamos);
  const listo = () => {
    const p = crear("p", e.reclamos.length ? "Ya decidiste todo. Podés cerrar el mes." : "No hay reclamos este mes.", "listo");
    p.role = "status";
    return p;
  };
  if (ctx.celu) {
    const abierto = faltan.find((r) => String(r.id) === ctx.detalle);
    if (abierto) {
      seccion.append(tarjeta(e, abierto, ctx));
      return seccion;
    }
    const resueltos = enMarcha(e.reclamos).length;
    seccion.append(crear("h2", "Reclamos"), ...avisoSinAyuda(e, ctx));
    seccion.append(faltan.length ? lista(e, ctx) : listo());
    if (resueltos) {
      const texto = resueltos === 1 ? "1 ya resuelto, en marcha. Está en Obras." : `${resueltos} ya resueltos, en marcha. Están en Obras.`;
      seccion.append(boton(texto, () => ctx.verEnMarcha(), "enlace", "ver-en-marcha"));
    }
    return seccion;
  }
  seccion.append(...avisoSinAyuda(e, ctx));
  const actual = reclamoActual(e, ctx.elegido);
  if (!actual) {
    seccion.append(crear("h2", "Reclamos"), listo());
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
