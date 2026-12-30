/** Sección Presupuesto. */
import {
  ajusteDeAreas,
  areas,
  costoDeRebajas,
  montoMovible,
  moverPlata,
  nivelDe,
  pasosDe,
  proyectarArea,
  proyectarTasa,
  proyectoVigente,
  tasas,
} from "../core/areas";
import { config } from "../core/config";
import { cuotas, detalleDeGastos, detalleDeIngresos, factorDePrecios, gastosFijos, ingresos } from "../core/caja";
import { cambiarMtm } from "../core/juego";
import type { Estado } from "../core/tipos";
import type { Contexto } from "./contexto";
import { boton, crear, plata } from "./dom";

let mover = { de: "cultura", a: "obras" };
let solapa: "areas" | "tasas" = "areas";

const porciento = (nivel: number) => `${nivel > 0 ? "+" : ""}${Math.round(nivel * 100)}%`;

/** Cómo quedaría el margen de un mes si el proyecto rigiera hoy. */
function margenes(e: Estado) {
  const proyecto = proyectoVigente(e);
  const pasos = Object.fromEntries(tasas.map((t) => [t.id, pasosDe(e, t.id)]));
  const cambio =
    (ajusteDeAreas(e.areas) - ajusteDeAreas(proyecto.areas) -
      (costoDeRebajas(proyecto.tasas) - costoDeRebajas(pasos))) *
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
    item.append(muestra, `${nombre} `, crear("b", plata(Math.round(monto))));
    lista.append(item);
  }
  caja.append(crear("h3", `${titulo} ${plata(Math.round(total))}`), dibujo, lista);
  return caja;
}

function barras(e: Estado) {
  const entra = detalleDeIngresos(e);
  const sale = detalleDeGastos(e);
  const caja = crear("div", "", "barras");
  caja.append(
    barra("Entra por mes", ingresos(e), [
      ["Coparticipación y fondos provinciales", entra.provinciales, "#1b667c"],
      ["Tasas municipales", entra.tasas, "#40741f"],
      ["Otros ingresos propios", entra.otrosPropios, "#5b6b2a"],
      ["Superávit de años anteriores (solo 2028)", entra.superavit, "#41545c"],
    ]),
    barra("Sale solo cada mes", gastosFijos(e) + cuotas(e), [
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
    crear("p", "Gasto por área, sin sueldos. Cada toque cambia 10% en el proyecto, que se vota de octubre a diciembre y rige desde enero.", "suave"),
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
    const monto = crear("b", plata(Math.round(a.monto * (1 + nuevo) * hoy)), "monto");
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
    monto > 0.05 ? `Pasar ${plata(Math.round(monto * hoy))} por mes` : "No se puede pasar plata así",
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

export function seccionDePresupuesto(e: Estado, ctx: Contexto) {
  function seccionDeTasas(e: Estado) {
    const caja = crear("section", "", "tasas");
    const proyecto = proyectoVigente(e);
    const hoy = factorDePrecios(e.mes);
    caja.append(crear("h3", "Tasas"), crear("p", "Rebajar pide 7 votos (Ley 1597, art. 111)."));
    for (const t of tasas) {
      const tarjeta = crear("article", "", "obra");
      const ahora = pasosDe(e, t.id);
      const nuevo = proyecto.tasas[t.id];
      const estadoDe = (n: number) =>
        n === 0 ? "se cobra entera" : t.pasos === 1 ? "eliminada" : `${n * 10}% menos`;
      tarjeta.append(
        crear("h3", t.nombre),
        crear("p", `Beneficia a: ${t.beneficia.toLowerCase()}.`),
        crear("p", `${t.pasos === 1 ? "Eliminarla" : "Cada 10%"} cuesta ${plata(Math.round(t.porMes * hoy))} por mes.`),
        crear("p", `Hoy ${estadoDe(ahora)}.`),
      );
      if (nuevo !== ahora) tarjeta.append(crear("p", `En el proyecto: ${estadoDe(nuevo)}.`, "estado"));
      for (const sentido of [1, -1] as const) {
        if (sentido === 1 ? nuevo >= t.pasos : nuevo <= 0) continue;
        const nombre = sentido === 1 ? (t.pasos === 1 ? "Eliminar" : "Bajar 10%") : "Deshacer";
        const b = boton(nombre, () => ctx.cambiar(proyectarTasa(e, t.id, sentido)), "opcion");
        b.dataset.foco = `tasa:${t.id}:${sentido}`;
        tarjeta.append(b);
      }
      caja.append(tarjeta);
    }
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

  const seccion = crear("section", "", "cuentas");
  const solapas = crear("div", "", "solapas");
  for (const [id, nombre] of [["areas", "Áreas"], ["tasas", "Tasas"]] as const) {
    const b = boton(
      nombre,
      () => {
        solapa = id;
        ctx.dibujar();
      },
      "",
      `solapa:${id}`,
    );
    b.setAttribute("aria-pressed", String(solapa === id));
    solapas.append(b);
  }
  const acciones = crear("div", "", "acciones");
  if (e.proyecto) {
    acciones.append(
      boton("Llevarlo al Concejo", () => ctx.verConcejo("presupuesto"), "principal", "al-concejo"),
      boton("Deshacer cambios", () => ctx.cambiar({ ...e, proyecto: undefined }), "", "deshacer"),
    );
  }
  seccion.append(
    crear("h2", "Presupuesto de cada mes"),
    saldo(e),
    barras(e),
    solapas,
    solapa === "areas" ? seccionDeAreas(e, ctx) : seccionDeTasas(e),
    acciones,
    crear(
      "p",
      "Base: Presupuesto 2027 de Santa Rosa (Ordenanza 7283/2026), dividido por 12. Son montos " +
        "presupuestados, no recaudados, en pesos de 2027. La inflación y los efectos del juego son ficticios.",
      "suave",
    ),
  );
  return seccion;
}
