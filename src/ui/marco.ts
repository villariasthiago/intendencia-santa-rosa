/** Lo que rodea al panel: indicadores, menú y línea de meses. No guarda estado. */
import { cuotas, gastosFijos, ingresos } from "../core/caja";
import { config } from "../core/config";
import { electoradoDe } from "../core/electorado";
import type { Estado } from "../core/tipos";
import { boton, crear, fecha, mesLargo, plata } from "./dom";
import { icono } from "./iconos";
import { lineaDeMeses, sinDecidir } from "./linea";
import { DE_GESTION } from "./navegacion";

export const SECCIONES = {
  reclamos: "Reclamos",
  obras: "Obras",
  concejo: "Concejo",
  presupuesto: "Presupuesto",
  municipio: "Municipio",
  diario: "Diario",
  gestion: "Gestión",
  calendario: "Calendario del mandato",
};
export type Seccion = keyof typeof SECCIONES;
export const ANCHAS: Seccion[] = ["concejo", "presupuesto", "municipio"];

/** Nombre, fecha, caja, aprobación, electorado y bancas. */
export function indicadores(
  e: Estado | undefined,
  abandonar: () => void,
  acerca: () => void,
  verPresupuesto: () => void,
): HTMLElement[] {
  const nombre = crear("div", "", "nombre");
  nombre.append(
    crear("h1", "Intendencia Santa Rosa"),
    crear("p", e ? `${mesLargo(e.mes)} de ${config.anioDeAsuncion + Math.floor((e.mes - 1) / 12)}, mes ${e.mes} de ${config.mesesDeMandato}` : "Campaña 2027"),
  );
  if (!e) return [nombre];

  const dato = (clase: string, grande: string, ...texto: (string | Node)[]) => {
    const caja = crear("div", "", `dato ${clase}`);
    const detalle = crear("div", "", "detalle");
    detalle.append(...texto);
    caja.append(crear("strong", grande), detalle);
    return caja;
  };

  const saldo = ingresos(e) - gastosFijos(e) - cuotas(e);
  const delMes = crear("b", `${saldo >= 0 ? "+" : "−"}${plata(Math.abs(Math.round(saldo)))}`, saldo < 0 ? "baja" : "sube");
  const caja = dato("caja", plata(Math.round(e.caja)), "en caja ", delMes, crear("span", " este mes", "solo-compu"));
  if (e.caja < 0) caja.classList.add("rojo");
  // La caja abre el presupuesto. Terminado el juego no hay nada que abrir.
  const deCaja = boton("", verPresupuesto, caja.className, "caja");
  deCaja.title = "Ver presupuesto y tasas";
  if (!e.fin) deCaja.append(...caja.childNodes);

  const minimo = config.aprobacionMinima;
  const barra = crear("div", "", "medidor");
  barra.setAttribute("aria-hidden", "true");
  const relleno = crear("span", "", "relleno");
  relleno.style.width = `${e.aprobacion}%`;
  const limite = crear("span", "", "limite");
  limite.style.left = `${minimo}%`;
  barra.append(relleno, limite);
  const aprobacion = dato("aprobacion", `${e.aprobacion}%`, "aprobación", barra, crear("small", `abajo de ${minimo} perdés`));

  const { completo } = config.electorado;
  const electorado = dato(
    "electorado",
    String(electoradoDe(e).valor),
    crear("span", "tu ", "solo-compu"),
    "electorado",
    crear("small", `desde ${completo} te vota completo`),
  );

  const alianza = e.concejo.filter((c) => c.partido === "lla" || e.aliados.includes(c.id)).length;
  const bancas = dato("bancas", `${alianza} de ${e.concejo.length}`, "bancas de la alianza");
  const cuando = dato("cuando", fecha(e.mes, config.anioDeAsuncion), `mes ${e.mes} de ${config.mesesDeMandato}`);

  const opciones = crear("details", "", "opciones");
  const titulo = crear("summary");
  titulo.setAttribute("aria-label", "Más opciones");
  titulo.dataset.foco = "opciones";
  titulo.append(icono("opciones"));
  const lista = crear("div");
  lista.append(
    boton("Acerca del juego", acerca, "", "acerca"),
    boton("Abandonar partida", abandonar, "", "abandonar"),
  );
  opciones.append(titulo, lista);
  return [nombre, e.fin ? caja : deCaja, aprobacion, electorado, cuando, bancas, opciones];
}

/** En el celular son cinco: Mapa, Reclamos, Obras, Concejo y Gestión. El mapa es no tener sección. */
export function menu(e: Estado, abierta: Seccion | undefined, celu: boolean, tocar: (s: Seccion | undefined) => void) {
  const ids: (Seccion | undefined)[] = celu
    ? [undefined, "reclamos", "obras", "concejo", "gestion"]
    : ["reclamos", "obras", "concejo", "presupuesto", "municipio", "diario"];
  // En el celular, lo de Gestión deja marcada su pestaña.
  const marcada = celu && abierta && DE_GESTION.includes(abierta) ? "gestion" : abierta;
  return ids.map((id) => {
    const b = boton("", () => tocar(id), "", `pestana:${id ?? "mapa"}`);
    b.setAttribute("aria-pressed", String(id === marcada));
    b.append(icono(id ?? "mapa", 28), crear("span", id ? SECCIONES[id] : "Mapa"));
    const cuantos = id === "reclamos" ? sinDecidir(e.reclamos).length : 0;
    if (cuantos) b.append(crear("span", String(cuantos), "cuenta"));
    return b;
  });
}

export function meses48(e: Estado) {
  const caja = crear("div", "", "meses");
  const tira = crear("ol", "", "tira");
  tira.setAttribute("aria-label", "Los 48 meses del mandato");
  for (const m of lineaDeMeses(e)) {
    const celda = crear("li");
    const marcas = [
      m.hoy && "hoy",
      m.temporal && "temporal",
      m.presupuesto && "vota",
      m.obras.length > 0 && "termina",
      m.eleccion && "eleccion",
      m.pasado && "pasado",
    ].filter(Boolean);
    celda.className = marcas.join(" ");
    const texto = [
      fecha(m.mes, config.anioDeAsuncion),
      m.hoy && "hoy",
      m.temporal && "temporada de temporales",
      m.presupuesto && "se vota el presupuesto",
      m.obras.length > 0 && `termina: ${m.obras.join(", ")}`,
      m.eleccion && "elección",
    ]
      .filter(Boolean)
      .join(", ");
    celda.title = texto;
    celda.setAttribute("aria-label", texto);
    tira.append(celda);
  }
  const leyenda = crear("p", "", "claves");
  leyenda.append(
    crear("span", "Hoy", "hoy"),
    crear("span", "Celeste: temporales", "temporal"),
    crear("span", "Naranja: presupuesto", "vota"),
    crear("span", "Punto: fin de obra"),
    crear("span", "Último mes: elección"),
  );
  caja.append(tira, leyenda);
  return caja;
}

export function botonDeCerrar(e: Estado, cerrar: () => void, foco = "cerrar") {
  const b = boton(`Cerrar ${mesLargo(e.mes).toLowerCase()}`, cerrar, "cerrar", foco);
  const faltan = sinDecidir(e.reclamos).length;
  b.append(
    crear("span", faltan === 0 ? "todo decidido" : faltan === 1 ? "1 reclamo sin decidir" : `${faltan} reclamos sin decidir`),
  );
  if (faltan === 0) b.classList.add("listo");
  return b;
}
