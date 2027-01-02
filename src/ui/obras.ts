/** Sección Obras: en un barrio, en la ciudad y en marcha. */
import { alcanza, factorDePrecios } from "../core/caja";
import { config } from "../core/config";
import { asfaltadas, costoDeCuadras } from "../core/cuadras";
import { cambiarMantenimiento, iniciarObra } from "../core/juego";
import { cuotaDe } from "../core/obras";
import { obras, type Estado, type Obra } from "../core/tipos";
import type { Contexto } from "./contexto";
import { eligiendoCuadras, panelDeCuadras } from "./cuadras";
import { boton, crear, meses, plata } from "./dom";
import { icono } from "./iconos";
import { enMarcha as resueltos } from "./linea";
import { andando, cuadrasEnObra, cuantasEnMarcha, pestanaDe, pideBarrio, PESTANAS, type Pestana } from "./pestanas";
import { reclamoEnMarcha } from "./reclamos";

let abierta: string | undefined;
let pestana: Pestana = "barrio";
export const abrirPestana = (p: Pestana) => (pestana = p);
export function abrirObra(e: Estado, id: string | undefined) {
  abierta = id;
  const obra = obras.find((o) => o.id === id);
  if (obra) pestana = pestanaDe(e, obra);
}

const vaA = (o: Obra) =>
  o.grande ? "Va al Concejo" : o.requiereVias ? "Parque Lineal" : (o.zona ?? (o.ciudad ? "Toda la ciudad" : "Elegís barrio"));

/** Por qué no se puede empezar esa obra, si no se puede. */
export function impedimentoDeObra(e: Estado, obra: Obra, barrio: string | undefined) {
  if (obra.requiereVias && e.convenioVias === false) return "Primero hay que conseguir el convenio por las vías.";
  if (pideBarrio(obra) && !barrio) return "Elegí un barrio.";
  if (e.obras.some((o) => o.obraId === obra.id && o.terminada && o.barrio === barrio && barrio)) {
    return "Ese barrio ya tiene esa obra.";
  }
  if (!alcanza(e.caja, cuotaDe(obra.id, e.mes, e.fondosProvinciales))) return "No alcanza la caja.";
}

export function botonDeEmpezar(e: Estado, obra: Obra, ctx: Contexto) {
  const barrio = pideBarrio(obra) ? ctx.barrio : undefined;
  const texto = !pideBarrio(obra) ? "Empezar la obra" : barrio ? `Empezar en ${barrio}` : "Elegí un barrio";
  const b = boton(texto, () => ctx.empezarObra(iniciarObra(e, obra.id, barrio)), "principal", `obra:${obra.id}`);
  b.disabled = !!impedimentoDeObra(e, obra, barrio);
  return b;
}

/** El corredor verde se explica y, si falta el convenio, lleva a su reclamo. */
function corredor(e: Estado, ctx: Contexto) {
  const partes: HTMLElement[] = [
    crear("p", "Paseo arbolado sobre las vías, desde el Parque Lineal hasta el ex Molino Werner."),
  ];
  if (e.convenioVias !== false) return partes;
  partes.push(crear("p", "Primero hay que conseguir el convenio por las vías.", "aviso"));
  const r = e.reclamos.find((x) => x.plantillaId === "suelo");
  if (r?.arreglo) partes.push(boton("El convenio está en trámite: ver", () => ctx.verEnMarcha(), "", "convenio"));
  else if (r) partes.push(boton("Ir a ese reclamo", () => ctx.abrirReclamo(r), "", "convenio"));
  return partes;
}

function detalle(e: Estado, obra: Obra, ctx: Contexto) {
  const caja = crear("div", "", "detalle-de-obra");
  const hechas = e.obras.filter((o) => o.obraId === obra.id);
  const terminadas = hechas.filter((o) => o.terminada);
  const barrios = terminadas.flatMap((o) => o.barrio ?? []).join(", ");
  if (terminadas.length > 0) caja.append(crear("p", barrios ? `Terminada en: ${barrios}.` : "Terminada.", "estado"));
  if (obra.etapas) {
    const tramos = [...obra.etapas.map((x) => x.cuota), obra.cuotas];
    caja.append(crear("p", `Rinde por etapas: en las cuotas ${tramos.join(", ")}.`));
  }
  if (andando(e, obra) || (!pideBarrio(obra) && terminadas.length > 0)) return caja;

  if (obra.cofinanciada && e.fondosProvinciales) caja.append(crear("p", "Con fondos provinciales: cuesta menos.", "estado"));
  if (e.compromisos.some((c) => c.obraId === obra.id && !c.cumplido)) {
    caja.append(crear("p", "Prometida en el Concejo.", "estado"));
  }
  if (obra.grande) {
    caja.append(
      crear("p", "Necesita la aprobación del Concejo."),
      boton("Tratarla en el Concejo", () => ctx.verConcejo(`obra:${obra.id}`), "principal", `obra:${obra.id}`),
    );
    return caja;
  }

  const barrio = pideBarrio(obra) ? ctx.barrio : undefined;
  if (pideBarrio(obra)) {
    caja.append(crear("p", "Tocá el barrio en el mapa, o elegilo de la lista, y confirmá."), ctx.lugar);
  } else if (obra.requiereVias) {
    caja.append(...corredor(e, ctx));
  } else {
    caja.append(crear("p", obra.zona ? `Va en: ${obra.zona}.` : "Es de toda la ciudad."));
  }
  const motivo = impedimentoDeObra(e, obra, barrio);
  // El corredor ya dice lo del convenio, y sin barrio el botón lo pide.
  if (motivo && !(obra.requiereVias && e.convenioVias === false) && !(pideBarrio(obra) && !barrio)) {
    caja.append(crear("p", motivo, "aviso"));
  }
  caja.append(botonDeEmpezar(e, obra, ctx));
  return caja;
}

const cuotasDe = (e: Estado, obra: Obra) => {
  const enMarcha = e.obras.find((o) => o.obraId === obra.id && !o.terminada);
  return `${obra.cuotas} cuotas de ${plata(enMarcha?.cuota ?? cuotaDe(obra.id, e.mes, e.fondosProvinciales))}`;
};

function avanceDe(e: Estado, obra: Obra) {
  const enMarcha = e.obras.find((o) => o.obraId === obra.id && !o.terminada);
  if (!enMarcha) return [];
  const donde = enMarcha.barrio ? ` en ${enMarcha.barrio}` : "";
  const avance = crear("progress");
  avance.max = obra.cuotas;
  avance.value = enMarcha.cuotasPagadas;
  avance.setAttribute("aria-label", `Avance de ${obra.nombre}`);
  return [crear("p", `En marcha${donde}: cuota ${enMarcha.cuotasPagadas} de ${obra.cuotas} pagada.`, "estado"), avance];
}

function fila(e: Estado, obra: Obra, ctx: Contexto) {
  const terminada = e.obras.some((o) => o.obraId === obra.id && o.terminada);
  const desplegada = !ctx.celu && (abierta === obra.id || !!ctx.elegido?.startsWith(`obra:${obra.id}:`));
  const t = crear("article", "", `obra${desplegada ? " abierta" : ""}${andando(e, obra) ? " en-marcha" : ""}`);
  t.dataset.obra = obra.id;
  const b = boton(
    "",
    () => {
      // En el celular cada obra tiene su pantalla; las de barrio se eligen sobre el mapa.
      if (ctx.celu) {
        if (pideBarrio(obra) && !andando(e, obra)) return ctx.elegirEnMapa(obra.id);
        return ctx.abrir(obra.id);
      }
      abierta = desplegada ? undefined : obra.id;
      ctx.soltarMarcador();
      if (!desplegada && pideBarrio(obra) && !andando(e, obra)) ctx.encuadrarParaElegir();
    },
    "renglon",
    `fila:${obra.id}`,
  );
  if (!ctx.celu) b.setAttribute("aria-expanded", String(desplegada));
  const cerrada = !pideBarrio(obra) && terminada;
  const falta = obra.requiereVias && e.convenioVias === false;
  b.append(
    icono(obra.id, 26),
    crear("strong", obra.nombre),
    crear("b", `+${obra.aprobacion} aprobación`, "sube"),
    crear("span", cerrada ? "Terminada" : cuotasDe(e, obra), "cuotas"),
    crear("span", falta ? "Falta el convenio" : vaA(obra), "destino"),
  );
  t.append(b, ...avanceDe(e, obra));
  if (desplegada) t.append(detalle(e, obra, ctx));
  return t;
}

function filaDeAsfalto(e: Estado, ctx: Contexto) {
  const t = crear("article", "", "obra");
  const b = boton("", () => ctx.elegirEnMapa("asfalto"), "renglon", "cuadras:elegir");
  b.append(
    icono("pavimento", 26),
    crear("strong", "Asfaltar calles de tierra"),
    crear("b", `+1 cada ${config.cuadras.porPuntoDeAprobacion} cuadras`, "sube"),
    crear("span", `${plata(costoDeCuadras(1, e.mes))} por cuadra`, "cuotas"),
    crear("span", `Elegís las cuadras. Van ${asfaltadas(e).length}`, "destino"),
  );
  t.append(b);
  return t;
}

function mantenimiento(e: Estado, ctx: Contexto) {
  const { costo, mesesParaProteger } = config.mantenimiento;
  const t = crear("article", "", "obra mantenimiento");
  const b = boton(
    e.mantenimiento ? "Cortar el mantenimiento" : "Activar el mantenimiento",
    () => ctx.aplicar(cambiarMantenimiento(e)),
    "",
    "mantenimiento",
  );
  const actual = !e.mantenimiento
    ? "Sin mantenimiento."
    : e.mesesDeMantenimiento >= mesesParaProteger
      ? "Activo: ya protege de los temporales."
      : `Activo: protege desde el mes ${mesesParaProteger} seguido (van ${e.mesesDeMantenimiento}).`;
  const titulo = crear("h3", "Canales y bombas al día");
  titulo.prepend(icono("escoba", 24));
  t.append(titulo, crear("p", `${plata(Math.round(costo * factorDePrecios(e.mes)))} por mes.`), crear("p", actual, "estado"), b);
  return t;
}

/** Obras, cuadras y reclamos ya resueltos que todavía no terminaron. */
function enMarcha(e: Estado, ctx: Contexto, visibles: Obra[]) {
  const cuadras = cuadrasEnObra(e).map(([barrio, n]) => {
    const t = crear("article", "", "obra en-marcha");
    const titulo = crear("h3", "Cuadras del plan de asfalto");
    titulo.prepend(icono("pavimento", 24));
    t.append(titulo, crear("p", `${barrio}: ${n === 1 ? "1 cuadra" : `${n} cuadras`}. Falta ${meses(1)}.`, "estado"));
    return t;
  });
  const lista = [
    ...visibles.filter((o) => andando(e, o)).map((o) => fila(e, o, ctx)),
    ...cuadras,
    ...resueltos(e.reclamos).map((r) => reclamoEnMarcha(e, r, ctx)),
  ];
  return lista.length ? lista : [crear("p", "No hay nada en marcha.", "suave")];
}

/** La pantalla de una obra en el celular. */
function pantallaDeObra(e: Estado, obra: Obra, ctx: Contexto) {
  const titulo = crear("h2", obra.nombre);
  return [
    titulo,
    crear("p", `${cuotasDe(e, obra)}. +${obra.aprobacion} aprobación.`, "estado"),
    ...avanceDe(e, obra),
    detalle(e, obra, ctx),
  ];
}

export function seccionDeObras(e: Estado, ctx: Contexto) {
  const visibles = obras.filter((o) => !o.retirada || e.obras.some((x) => x.obraId === o.id));
  if (ctx.celu) {
    const obra = visibles.find((o) => o.id === ctx.detalle);
    if (obra) {
      const seccion = crear("section", "", "obras");
      seccion.append(...pantallaDeObra(e, obra, ctx));
      return seccion;
    }
  }
  // Las cuadras: en compu, en el panel; en el celular, esta es la lista para elegir sin tocar el mapa.
  if (eligiendoCuadras()) return panelDeCuadras(e, ctx);

  const seccion = crear("section", "", "obras");
  const solapas = crear("div", "", "solapas");
  for (const [id, nombre] of Object.entries(PESTANAS) as [Pestana, string][]) {
    const cuantas = id === "marcha" ? cuantasEnMarcha(e) : 0;
    const b = boton(cuantas ? `${nombre} (${cuantas})` : nombre, () => {
      pestana = id;
      ctx.dibujar();
    }, "", `obras:${id}`);
    b.setAttribute("aria-pressed", String(pestana === id));
    solapas.append(b);
  }
  seccion.append(crear("h2", "Obras"), solapas);
  const de = (p: Pestana) => visibles.filter((o) => pestanaDe(e, o) === p);
  if (pestana === "marcha") seccion.append(...enMarcha(e, ctx, visibles));
  else if (pestana === "barrio") {
    seccion.append(
      crear("p", "Elegís la obra y después el barrio, en el mapa.", "suave"),
      filaDeAsfalto(e, ctx),
      ...de("barrio").map((o) => fila(e, o, ctx)),
    );
  } else {
    const ciudad = de("ciudad");
    seccion.append(
      crear("p", "Van en un lugar fijo o sirven a toda la ciudad. No se elige barrio.", "suave"),
      ...ciudad.filter((o) => !o.grande).map((o) => fila(e, o, ctx)),
      mantenimiento(e, ctx),
      crear("h3", "Necesitan votos del Concejo", "grupo"),
      ...ciudad.filter((o) => o.grande).map((o) => fila(e, o, ctx)),
    );
  }
  return seccion;
}
