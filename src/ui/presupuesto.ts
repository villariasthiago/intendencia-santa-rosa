/** Sección Presupuesto. */
import {
  ajusteDeAreas,
  areas,
  casoDe,
  cobradoCon,
  perdidaCon,
  textoDeValor,
  topeDe,
  baseDe,
  montoEnPie,
  montoMovible,
  moverPlata,
  nivelDe,
  pasosDe,
  proyectarArea,
  fijarTasa,
  proyectoVigente,
  tasas,
  indices,
  recaudacionDe,
  valorCon,
  valorDe,
  type Tasa,
} from "../core/areas";
import { MAYORIA } from "../core/concejo";
import { config } from "../core/config";
import { cuotas, detalleDeGastos, detalleDeIngresos, factorDePrecios, gastosFijos, ingresos } from "../core/caja";
import { cambiarMtm } from "../core/juego";
import type { Estado } from "../core/tipos";
import funciones from "../data/funciones.json";
import type { Contexto } from "./contexto";
import { boton, crear, plata } from "./dom";
import { gastoTotal, porAnioYMes, porMesYAnio, textoDelArea } from "./gasto";

let mover = { de: "cultura", a: "obras" };
type Solapa = "resumen" | "areas" | "tasas" | "economia";
let solapa: Solapa | undefined;
export const abrirTasas = () => (solapa = "tasas");

const porciento = (nivel: number) => `${nivel > 0 ? "+" : ""}${Math.round(nivel * 100)}%`;

/** Cómo quedaría el margen de un mes si el proyecto rigiera hoy. */
function margenes(e: Estado) {
  const proyecto = proyectoVigente(e);
  const pasos = Object.fromEntries(tasas.map((t) => [t.id, pasosDe(e, t.id)]));
  const cambio =
    (ajusteDeAreas(e.areas, e) - ajusteDeAreas(proyecto.areas, e) -
      (perdidaCon(proyecto.tasas) - perdidaCon(pasos))) *
    factorDePrecios(e.mes);
  const hoy = ingresos(e) - gastosFijos(e) - cuotas(e);
  return { hoy, conCambios: hoy + cambio };
}

function saldo(e: Estado) {
  const { hoy, conCambios } = margenes(e);
  const caja = crear("div", "", "saldo");
  const texto = e.proyecto
    ? "Con estos cambios te quedan por mes"
    : "Te queda para reclamos y obras, por mes";
  const monto = crear("strong", plata(Math.round(conCambios)), conCambios < hoy - 0.5 || conCambios < 0 ? "baja" : "sube");
  caja.append(crear("span", texto), monto);
  caja.append(crear("span", `${plata(Math.round(conCambios) * 12)} por año`, "despues"));
  if (e.proyecto) {
    caja.append(crear("span", `Caja después de un mes así: ${plata(Math.round(e.caja + conCambios))}`, "despues"));
  }
  caja.setAttribute("role", "status");
  return caja;
}

/** Una barra partida y, abajo, cada parte con su monto. */
function barra(titulo: string, total: number, partes: [string, number, string][]) {
  const caja = crear("div", "", "barra-de-plata");
  const dibujo = crear("div", "", "tramos");
  dibujo.setAttribute("aria-hidden", "true");
  const lista = crear("ul");
  for (const [nombre, monto, color] of partes) {
    if (monto === 0) continue;
    const tramo = crear("span");
    tramo.style.flexGrow = String(Math.max(0, monto));
    tramo.style.background = color;
    dibujo.append(tramo);
    const item = crear("li");
    const muestra = crear("span", "", "muestra");
    muestra.style.background = color;
    item.append(
      muestra,
      `${nombre} `,
      crear("b", plata(Math.round(monto))),
      ` · ${plata(Math.round(monto) * 12)} por año`,
    );
    lista.append(item);
  }
  caja.append(crear("h3", `${titulo}: ${porMesYAnio(Math.round(total))}`), dibujo, lista);
  return caja;
}

function barras(e: Estado) {
  const entra = detalleDeIngresos(e);
  const sale = detalleDeGastos(e);
  const caja = crear("div", "", "barras");
  caja.append(
    barra("Entra", ingresos(e), [
      ["Coparticipación y fondos provinciales", entra.provinciales, "#1b667c"],
      ["Tasas municipales", entra.tasas, "#40741f"],
      ["Otros ingresos propios", entra.otrosPropios, "#5b6b2a"],
      ["Superávit de años anteriores (solo 2028)", entra.superavit, "#41545c"],
    ]),
    barra("Sale solo", gastosFijos(e) + cuotas(e), [
      ["Personal", sale.personal, "#96490f"],
      ["Bienes y servicios", sale.bienesYServicios, "#7a5a2b"],
      ["Transferencias y deuda", sale.transferencias, "#6b4a4a"],
      ["Canales y bombas", sale.mantenimiento, "#41545c"],
      ["Cambios por área", sale.ajusteDeAreas, "#2d4f9e"],
      ["Cuotas de obras y préstamos", cuotas(e), "#4d4d18"],
    ]),
  );
  return caja;
}

function seccionDeAreas(e: Estado, ctx: Contexto) {
  const caja = crear("section", "", "areas");
  const proyecto = proyectoVigente(e);
  const hoy = factorDePrecios(e.mes);
  const mayor = Math.max(...areas.map((a) => a.monto)) * (1 + config.areas.aumentoMaximo);
  caja.append(
    crear("p", "La barra y el primer monto son lo que se puede mover por mes, sin sueldos. Cada toque cambia 10% en el proyecto, que se vota de octubre a diciembre y rige desde enero.", "suave"),
    crear("p", `Todo el municipio, Presupuesto 2027: ${porAnioYMes(gastoTotal)}.`, "estado"),
    crear("p", "Lo que falta para llegar al total de cada área son obras, bienes de capital y deuda. Acá las obras se pagan cuando las hacés.", "suave"),
  );
  for (const a of areas) {
    const ahora = nivelDe(e, a.id);
    const nuevo = a.fija ? ahora : proyecto.areas[a.id];
    const fila = crear("div", "", "area");
    const nombre = crear("strong", a.nombre);
    const medida = crear("div", "", "medida");
    medida.setAttribute("aria-hidden", "true");
    const lleno = crear("span");
    lleno.style.width = `${(100 * a.monto * (1 + nuevo)) / mayor}%`;
    medida.append(lleno);
    const porMes = montoEnPie(e, a) * (1 + nuevo) * hoy;
    const monto = crear("b", plata(Math.round(porMes)), "monto");
    monto.append(crear("small", `${plata(Math.round(porMes * 12))} por año`, "por-anio"));
    const nota = crear("span", porciento(nuevo), nuevo < 0 ? "baja" : "sube");
    if (nuevo === 0) nota.textContent = "";
    if (Math.abs(nuevo - ahora) > 0.001) nota.textContent = `${porciento(nuevo)} (hoy ${porciento(ahora)})`;
    nota.classList.add("nivel");
    fila.append(nombre, medida, monto, nota);
    if (a.fija) {
      fila.append(crear("span", "No se toca", "suave botones"));
    } else {
      const botones = crear("span", "", "botones");
      for (const [sentido, signo, texto] of [[-1, "−", "Recortar"], [1, "+", "Sumar"]] as const) {
        const b = boton(signo, () => ctx.cambiar(proyectarArea(e, a.id, sentido)), "signo", `area:${a.id}:${sentido}`);
        b.setAttribute("aria-label", `${texto} 10% en ${a.nombre}`);
        botones.append(b);
      }
      fila.append(botones);
    }
    const que = (funciones.areas as Record<string, string>)[a.id];
    if (que) fila.append(crear("span", que, "que-hace"));
    fila.append(...textoDelArea(a.id).map((t) => crear("span", t, "del-area")));
    caja.append(fila);
  }

  const elegir = (cual: "de" | "a", etiqueta: string) => {
    const rotulo = crear("label", etiqueta);
    const selector = crear("select");
    selector.dataset.foco = `mover:${cual}`;
    for (const a of areas.filter((x) => !x.fija)) selector.append(new Option(a.nombre, a.id));
    selector.value = mover[cual];
    selector.addEventListener("change", () => {
      mover = { ...mover, [cual]: selector.value };
      ctx.dibujar();
    });
    rotulo.append(selector);
    return rotulo;
  };
  const monto = montoMovible(e, mover.de, mover.a);
  const pasar = boton(
    monto > 0.05 ? `Pasar ${porMesYAnio(Math.round(monto * hoy))}` : "No se puede pasar plata así",
    () => ctx.cambiar(moverPlata(e, mover.de, mover.a)),
    "",
    "mover",
  );
  pasar.disabled = monto <= 0.05;
  const bloque = crear("div", "", "mover");
  bloque.append(
    crear("h3", "Mover plata ahora"),
    crear("p", "Sin cambiar el total lo decidís vos (Presupuesto 2027, art. 6). Borra el proyecto.", "suave"),
    elegir("de", "Sale de"),
    elegir("a", "Va a"),
    pasar,
  );
  caja.append(bloque);
  return caja;
}

const unaCifra = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

function tarjetaDeTasa(e: Estado, ctx: Contexto, t: Tasa) {
  const proyecto = proyectoVigente(e);
  const hoy = factorDePrecios(e.mes);
  const ahora = valorDe(e, t);
  const nuevo = valorCon(t, proyecto.tasas[t.id]);
  const tarjeta = crear("article", "", "tasa");
  tarjeta.dataset.tasa = t.id;
  tarjeta.append(
    crear("h4", t.nombre),
    crear("p", `${t.paga} Si se saca: ${t.deja.charAt(0).toLowerCase()}${t.deja.slice(1)}`, "suave"),
    crear("p", `Hoy: ${textoDeValor(t, ahora)} ${t.sobre}. Recauda ${porMesYAnio(recaudacionDe(e, t) * hoy)}.`),
  );

  const redondo = (n: number) => String(Math.round(n * 1000) / 1000);
  const controles = crear("div", "", "valor-de-tasa");
  const control = (tipo: "range" | "number", etiqueta: string) => {
    const campo = crear("input");
    Object.assign(campo, {
      type: tipo,
      min: "0",
      max: redondo(t.real * topeDe(t)),
      step: tipo === "range" ? String(t.pasoReal) : "any",
      value: redondo(t.real * nuevo),
    });
    campo.setAttribute("aria-label", etiqueta);
    campo.dataset.foco = `tasa:${t.id}:${tipo}`;
    campo.addEventListener("change", () => {
      if (campo.value !== "") ctx.cambiar(fijarTasa(e, t.id, Number(campo.value) / t.real));
    });
    return campo;
  };
  const barraDeValor = control("range", `${t.nombre}: valor`);
  const numero = control("number", `${t.nombre}: valor escrito`);
  barraDeValor.addEventListener("input", () => (numero.value = barraDeValor.value));
  controles.append(barraDeValor, numero, crear("span", t.unidad));
  tarjeta.append(controles, crear("p", casoDe(t, nuevo), "caso"));

  const cambia = baseDe(t) * (cobradoCon(ahora) - cobradoCon(nuevo)) * hoy;
  if (Math.abs(cambia) > 0.05) {
    tarjeta.append(
      crear(
        "p",
        cambia > 0 && nuevo > ahora
          ? `En el proyecto: tan cara, muchos no pagan. Entran ${porMesYAnio(cambia)} menos.`
          : cambia > 0
          ? `En el proyecto: el municipio deja de cobrar ${porMesYAnio(cambia)}.`
          : `En el proyecto: el municipio cobra más: ${porMesYAnio(-cambia)}.`,
        cambia > 0 ? "estado" : "aviso",
      ),
    );
  }
  if (nuevo > config.tasas.cumplimientoDesde + 1e-6) {
    tarjeta.append(crear("p", "Es más del doble que hoy: cada vez paga menos gente y cierran locales.", "aviso"));
  }
  return tarjeta;
}

function seccionDeTasas(e: Estado, ctx: Contexto) {
  const caja = crear("section", "", "tasas");
  caja.append(
    crear(
      "p",
      "Escribí cada tasa como figura en la Tarifaria. Se vota con el presupuesto y rige desde enero. " +
        `Cambiarlas pide ${MAYORIA} votos (Ley 1597, arts. 110 y 111).`,
    ),
    crear(
      "p",
      "Las tasas por servicios tienen un límite legal: el costo más hasta 30 % (art. 109). El costo real no " +
        `se conoce; el tope de ${config.tasas.topeDeSuba.toLocaleString("es-AR")} veces es del juego, como los demás. ` +
        "Los ejemplos en pesos usan el módulo de 2026.",
      "suave",
    ),
    ...tasas.map((t) => tarjetaDeTasa(e, ctx, t)),
  );
    const congelado = e.mtmDesde !== undefined;
    const mtm = boton(
      congelado ? "Volver a actualizar el módulo tributario" : "Congelar el módulo tributario",
      () => ctx.aplicar(cambiarMtm(e)),
    );
    mtm.dataset.foco = "mtm";
    caja.append(
      crear("p", congelado ? "Módulo congelado: las tasas no siguen la inflación." : "Sin Concejo (Ord. 6985/2023, art. 63 bis)."),
      mtm,
    );
  return caja;
}

function seccionDeEconomia(e: Estado) {
  const caja = crear("section", "", "economia");
  const n = indices(e);
  const hoy = factorDePrecios(e.mes);
  const tabla = crear("table");
  const filas: [string, string][] = [
    [
      n.enLaGente >= 0 ? "Plata que queda en manos de la gente" : "Plata que sale de la gente",
      porMesYAnio(Math.abs(n.enLaGente) * hoy),
    ],
    ["Inversión privada", unaCifra(n.inversion)],
    ["Locales abiertos", unaCifra(n.locales)],
    ["Empleo privado", unaCifra(n.empleo)],
    ["Confianza (0 a 100)", unaCifra(n.confianza)],
    ["Vuelve al municipio por más actividad", porMesYAnio(n.volvio * hoy)],
  ];
  tabla.append(
    ...filas.map(([nombre, valor]) => {
      const fila = crear("tr");
      fila.append(crear("th", nombre), crear("td", valor));
      return fila;
    }),
  );
  caja.append(
    crear(
      "p",
      "Lo que no se cobra se consume, se invierte o se guarda. Con demora, el consumo y la inversión mueven " +
        "seguridad e higiene, habilitaciones y construcción. Con caja en rojo, déficit, deuda o cambios " +
        "seguidos, se invierte menos.",
    ),
    tabla,
    crear("p", "Los índices arrancan en 100. Todos estos efectos son ficticios: una baja no siempre se paga sola.", "suave"),
  );
  return caja;
}

/** Lo que se hace con un proyecto armado. En el celular va fijo abajo. */
export function accionesDeProyecto(e: Estado, ctx: Contexto) {
  if (!e.proyecto) return;
  const acciones = crear("div", "", "acciones");
  acciones.append(
    boton("Llevarlo al Concejo", () => ctx.verConcejo("presupuesto"), "principal", "al-concejo"),
    boton("Deshacer cambios", () => ctx.cambiar({ ...e, proyecto: undefined }), "", "deshacer"),
  );
  return acciones;
}

export function seccionDePresupuesto(e: Estado, ctx: Contexto) {
  const seccion = crear("section", "", "cuentas");
  // En el celular las barras son una pestaña más; en compu están siempre.
  let abierta = solapa ?? (ctx.celu ? "resumen" : "areas");
  if (!ctx.celu && abierta === "resumen") abierta = "areas";
  const solapas = crear("div", "", "solapas");
  const nombres: [Solapa, string][] = [["areas", "Áreas"], ["tasas", "Tasas"], ["economia", "Economía"]];
  if (ctx.celu) nombres.unshift(["resumen", "Resumen"]);
  for (const [id, nombre] of nombres) {
    const b = boton(
      nombre,
      () => {
        solapa = id;
        ctx.dibujar();
      },
      "",
      `solapa:${id}`,
    );
    b.setAttribute("aria-pressed", String(abierta === id));
    solapas.append(b);
  }
  const cuerpo =
    abierta === "resumen"
      ? barras(e)
      : abierta === "areas"
        ? seccionDeAreas(e, ctx)
        : abierta === "tasas"
          ? seccionDeTasas(e, ctx)
          : seccionDeEconomia(e);
  const acciones = ctx.celu ? undefined : accionesDeProyecto(e, ctx);
  seccion.append(
    crear("h2", "Presupuesto de cada mes"),
    saldo(e),
    ...(ctx.celu ? [solapas, cuerpo] : [barras(e), solapas, cuerpo]),
    ...(acciones ? [acciones] : []),
    crear(
      "p",
      "Base: Presupuesto 2027 de Santa Rosa (Ordenanza 7283/2026), dividido por 12. Son montos " +
        "presupuestados, no recaudados, en pesos de 2027. La inflación y los efectos del juego son ficticios.",
      "suave",
    ),
  );
  return seccion;
}
