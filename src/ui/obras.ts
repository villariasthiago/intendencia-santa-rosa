/** Sección Obras. */
import { factorDePrecios } from "../core/caja";
import { config } from "../core/config";
import { cambiarMantenimiento, iniciarObra } from "../core/juego";
import { cuotaDe } from "../core/obras";
import { obras, type Estado, type Obra } from "../core/tipos";
import type { Contexto } from "./contexto";
import { boton, crear, plata } from "./dom";

export function seccionDeObras(e: Estado, ctx: Contexto) {
  function tarjetaDeObra(e: Estado, obra: Obra) {
    const hechas = e.obras.filter((o) => o.obraId === obra.id);
    const enMarcha = hechas.find((o) => !o.terminada);
    const terminadas = hechas.filter((o) => o.terminada);
    const t = crear("article", "", "obra");
    t.dataset.obra = obra.id;
    if (ctx.elegido?.startsWith(`obra:${obra.id}:`)) t.classList.add("elegido");
    t.append(crear("h3", `${obra.icono} ${obra.nombre}`));
    if (terminadas.length > 0) {
      const barrios = terminadas.flatMap((o) => o.barrio ?? []).join(", ");
      t.append(crear("p", barrios ? `Terminada en: ${barrios}.` : "Terminada.", "estado"));
    }
    if (enMarcha) {
      const donde = enMarcha.barrio ? ` en ${enMarcha.barrio}` : "";
      const avance = `En marcha${donde}: cuota ${enMarcha.cuotasPagadas} de ${obra.cuotas} pagada.`;
      t.append(crear("p", avance, "estado"));
      return t;
    }
    if ((obra.grande || obra.ciudad) && terminadas.length > 0) return t;
    const cuota = cuotaDe(obra.id, e.mes, e.fondosProvinciales);
    t.append(
      crear("p", `${obra.cuotas} cuotas de ${plata(cuota)}. +${obra.aprobacion} al terminar.`),
    );
    if (obra.cofinanciada && e.fondosProvinciales) {
      t.append(crear("p", "Con fondos provinciales: cuesta menos.", "estado"));
    }
    if (obra.etapas) {
      const tramos = [...obra.etapas.map((x) => x.cuota), obra.cuotas];
      t.append(crear("p", `Rinde por etapas: en las cuotas ${tramos.join(", ")}.`));
    }
    const promesa = e.compromisos.find((c) => c.obraId === obra.id && !c.cumplido);
    if (promesa) t.append(crear("p", "Prometida en el Concejo.", "estado"));
    if (obra.grande) {
      t.append(
        crear("p", "Necesita la aprobación del Concejo."),
        boton("Tratarla en el Concejo", () => ctx.verConcejo(`obra:${obra.id}`)),
      );
      return t;
    }
    if (obra.ciudad) {
      const empezar = boton("Empezar la obra", () => ctx.aplicar(iniciarObra(e, obra.id)));
      empezar.dataset.foco = `obra:${obra.id}`;
      const traba = obra.requiereVias && e.convenioVias === false;
      empezar.disabled = !!traba;
      const donde = obra.requiereVias
        ? traba
          ? "Primero hay que conseguir el convenio por el suelo de las vías."
          : "Va en el Parque Lineal."
        : obra.zona
          ? `Va en: ${obra.zona}.`
          : "Es de toda la ciudad.";
      t.append(crear("p", donde), empezar);
      return t;
    }
    const empezarObra = boton(
      ctx.barrio ? `Empezar en ${ctx.barrio}` : "Elegí un barrio en el mapa",
      () => ctx.aplicar(iniciarObra(e, obra.id, ctx.barrio!)),
    );
    empezarObra.disabled = !ctx.barrio || terminadas.some((o) => o.barrio === ctx.barrio);
    empezarObra.dataset.foco = `obra:${obra.id}`;
    t.append(empezarObra);
    return t;
  }

  function tarjetaDeMantenimiento(e: Estado) {
    const { costo, mesesParaProteger } = config.mantenimiento;
    const t = crear("article", "", "obra");
    const texto = e.mantenimiento ? "Cortar el mantenimiento" : "Activar el mantenimiento";
    const b = boton(texto, () => ctx.aplicar(cambiarMantenimiento(e)));
    b.dataset.foco = "mantenimiento";
    const protege = e.mesesDeMantenimiento >= mesesParaProteger;
    const estadoActual = !e.mantenimiento
      ? "Sin mantenimiento."
      : protege
        ? "Activo: ya protege de los temporales."
        : `Activo: protege desde el mes ${mesesParaProteger} seguido (van ${e.mesesDeMantenimiento}).`;
    t.append(
      crear("h3", "🧹 Canales y bombas al día"),
      crear("p", `${plata(Math.round(costo * factorDePrecios(e.mes)))} por mes.`),
      crear("p", estadoActual, "estado"),
      b,
    );
    return t;
  }

  function seccionDeObras(e: Estado) {
    const seccion = crear("section", "", "obras");
    seccion.append(ctx.lugar, tarjetaDeMantenimiento(e));
    seccion.append(...obras.map((o) => tarjetaDeObra(e, o)));
    return seccion;
  }

  return seccionDeObras(e);
}
