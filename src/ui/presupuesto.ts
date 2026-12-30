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
import { cuotas, detalleDeGastos, detalleDeIngresos, factorDePrecios, gastosFijos, ingresos } from "../core/caja";
import { cambiarMtm } from "../core/juego";
import type { Estado } from "../core/tipos";
import type { Contexto } from "./contexto";
import { boton, crear, plata } from "./dom";

let mover = { de: "cultura", a: "obras" };

export function seccionDePresupuesto(e: Estado, ctx: Contexto) {
  /** De dónde viene la plata y en qué se va. */
  function seccionDeCuentas(e: Estado) {
    const seccion = crear("section", "", "cuentas");
    const lista = (titulo: string, filas: [string, number][]) => {
      const dl = crear("dl");
      for (const [nombre, monto] of filas) {
        if (monto === 0) continue;
        dl.append(crear("dt", nombre), crear("dd", plata(Math.round(monto))));
      }
      seccion.append(crear("h3", titulo), dl);
    };
    const entra = detalleDeIngresos(e);
    const sale = detalleDeGastos(e);
    lista("Entra por mes", [
      ["Tasas municipales", entra.tasas],
      ["Otros ingresos propios", entra.otrosPropios],
      ["Coparticipación y fondos provinciales", entra.provinciales],
      ["Superávit de años anteriores (solo 2028)", entra.superavit],
      ["Total", ingresos(e)],
    ]);
    lista("Sale solo cada mes", [
      ["Personal", sale.personal],
      ["Bienes y servicios", sale.bienesYServicios],
      ["Transferencias y deuda", sale.transferencias],
      ["Canales y bombas", sale.mantenimiento],
      ["Cambios por área", sale.ajusteDeAreas],
      ["Cuotas de obras y préstamos", cuotas(e)],
      ["Total", gastosFijos(e) + cuotas(e)],
    ]);
    const margen = ingresos(e) - gastosFijos(e) - cuotas(e);
    seccion.append(
      crear("p", `Te queda para reclamos y obras: ${plata(margen)} por mes.`, "estado"),
      crear(
        "p",
        "Base: Presupuesto 2027 de Santa Rosa (Ordenanza 7283/2026), dividido por 12. Son montos " +
          "presupuestados, no recaudados, en pesos de 2027. La inflación del juego es ficticia.",
        "origen",
      ),
    );
    if (e.proyecto) seccion.append(resumenDelProyecto(e));
    seccion.append(seccionDeAreas(e), seccionDeTasas(e));
    return seccion;
  }


  const porciento = (nivel: number) => `${nivel > 0 ? "+" : ""}${Math.round(nivel * 100)}%`;

  function seccionDeAreas(e: Estado) {
    const caja = crear("section", "", "areas");
    const proyecto = proyectoVigente(e);
    const hoy = factorDePrecios(e.mes);
    caja.append(
      crear("h3", "Gasto por área, sin personal"),
      crear("p", "Los botones arman el proyecto que se vota de octubre a diciembre y rige desde enero."),
    );
    for (const a of areas) {
      const t = crear("article", "", "obra");
      const ahora = nivelDe(e, a.id);
      t.append(
        crear("h3", a.nombre),
        crear("p", `${plata(Math.round(a.monto * (1 + ahora) * hoy))} por mes (${porciento(ahora)}).`),
      );
      if (!a.fija) {
        const nuevo = proyecto.areas[a.id];
        if (Math.abs(nuevo - ahora) > 0.001) {
          t.append(crear("p", `En el proyecto: ${porciento(nuevo)}.`, "estado"));
        }
        for (const [sentido, nombre] of [[-1, "Recortar 10%"], [1, "Sumar 10%"]] as const) {
          const b = boton(nombre, () => ctx.cambiar(proyectarArea(e, a.id, sentido)), "opcion");
          b.dataset.foco = `area:${a.id}:${sentido}`;
          t.append(b);
        }
      }
      caja.append(t);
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
    );
    pasar.disabled = monto <= 0.05;
    pasar.dataset.foco = "mover";
    caja.append(
      crear("h3", "Mover plata ahora"),
      crear("p", "Sin cambiar el total lo decidís vos (Presupuesto 2027, art. 6). Borra el proyecto."),
      elegir("de", "Sale de"),
      elegir("a", "Va a"),
      pasar,
    );
    return caja;
  }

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

  /** Cómo quedaría el margen si el proyecto rigiera hoy. */
  function resumenDelProyecto(e: Estado) {
    const proyecto = proyectoVigente(e);
    const pasos = Object.fromEntries(tasas.map((t) => [t.id, pasosDe(e, t.id)]));
    const cambio =
      (ajusteDeAreas(e.areas) - ajusteDeAreas(proyecto.areas) -
        (costoDeRebajas(proyecto.tasas) - costoDeRebajas(pasos))) *
      factorDePrecios(e.mes);
    const margen = ingresos(e) - gastosFijos(e) - cuotas(e);
    const caja = crear("div");
    caja.append(
      crear("p", `Con el proyecto te quedarían ${plata(Math.round(margen + cambio))} por mes.`, "estado"),
      boton("Llevarlo al Concejo", () => ctx.verConcejo("presupuesto")),
    );
    return caja;
  }

  return seccionDeCuentas(e);
}
