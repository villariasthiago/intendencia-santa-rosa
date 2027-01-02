/** Sección Obras: filas que se despliegan. Primero las que están en marcha. */
import { alcanza, factorDePrecios } from "../core/caja";
import { config } from "../core/config";
import { cambiarMantenimiento, iniciarObra } from "../core/juego";
import { cuotaDe } from "../core/obras";
import { obras, type Estado, type Obra } from "../core/tipos";
import type { Contexto } from "./contexto";
import { eligiendoCuadras, panelDeCuadras, tarjetaDeCuadras } from "./cuadras";
import { boton, crear, plata } from "./dom";
import { icono } from "./iconos";
import { enMarcha as resueltos } from "./linea";
import { reclamoEnMarcha } from "./reclamos";

let abierta: string | undefined;
export const abrirObra = (id: string | undefined) => (abierta = id);

const vaA = (o: Obra) =>
  o.grande ? "Va al Concejo" : o.requiereVias ? "Parque Lineal" : (o.zona ?? (o.ciudad ? "Toda la ciudad" : "Elegís barrio"));

function detalle(e: Estado, obra: Obra, ctx: Contexto) {
  const caja = crear("div", "", "detalle-de-obra");
  const hechas = e.obras.filter((o) => o.obraId === obra.id);
  const terminadas = hechas.filter((o) => o.terminada);
  const enMarcha = hechas.find((o) => !o.terminada);
  const barrios = terminadas.flatMap((o) => o.barrio ?? []).join(", ");
  if (terminadas.length > 0) caja.append(crear("p", barrios ? `Terminada en: ${barrios}.` : "Terminada.", "estado"));
  if (obra.etapas) {
    const tramos = [...obra.etapas.map((x) => x.cuota), obra.cuotas];
    caja.append(crear("p", `Rinde por etapas: en las cuotas ${tramos.join(", ")}.`));
  }
  if (enMarcha || ((obra.grande || obra.ciudad) && terminadas.length > 0)) return caja;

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

  const sinPlata = !alcanza(e.caja, cuotaDe(obra.id, e.mes, e.fondosProvinciales));
  let texto = "Empezar la obra";
  let motivo: string | undefined;
  let barrio: string | undefined;
  if (obra.ciudad) {
    if (obra.requiereVias && e.convenioVias === false) {
      motivo = "Primero hay que conseguir el convenio por el suelo de las vías.";
    }
    const donde = obra.requiereVias ? "Va en el Parque Lineal." : obra.zona ? `Va en: ${obra.zona}.` : "Es de toda la ciudad.";
    caja.append(crear("p", donde));
  } else {
    barrio = ctx.barrio;
    caja.append(crear("p", "Tocá el barrio en el mapa, o elegilo en la lista de arriba, y confirmá."));
    texto = barrio ? `Empezar en ${barrio}` : "Elegí un barrio";
    if (barrio && terminadas.some((o) => o.barrio === barrio)) motivo = "Ese barrio ya tiene esa obra.";
  }
  if (!motivo && sinPlata) motivo = "No alcanza la caja.";
  const empezar = boton(texto, () => ctx.aplicar(iniciarObra(e, obra.id, barrio)), "principal", `obra:${obra.id}`);
  empezar.disabled = !!motivo || (!obra.ciudad && !barrio);
  if (motivo) caja.append(crear("p", motivo, "aviso"));
  caja.append(empezar);
  return caja;
}

function fila(e: Estado, obra: Obra, ctx: Contexto) {
  const enMarcha = e.obras.find((o) => o.obraId === obra.id && !o.terminada);
  const terminada = e.obras.some((o) => o.obraId === obra.id && o.terminada);
  const desplegada = abierta === obra.id || !!ctx.elegido?.startsWith(`obra:${obra.id}:`);
  const t = crear("article", "", `obra${desplegada ? " abierta" : ""}${enMarcha ? " en-marcha" : ""}`);
  t.dataset.obra = obra.id;
  const b = boton(
    "",
    () => {
      abrirObra(desplegada ? undefined : obra.id);
      ctx.soltarMarcador();
    },
    "renglon",
    `fila:${obra.id}`,
  );
  b.setAttribute("aria-expanded", String(desplegada));
  const cuota = cuotaDe(obra.id, e.mes, e.fondosProvinciales);
  const cerrada = (obra.grande || obra.ciudad) && terminada;
  b.append(
    icono(obra.id, 26),
    crear("strong", obra.nombre),
    crear("b", `+${obra.aprobacion} aprobación`, "sube"),
    crear("span", cerrada ? "Terminada" : `${obra.cuotas} cuotas de ${plata(enMarcha?.cuota ?? cuota)}`, "cuotas"),
    crear("span", vaA(obra), "destino"),
  );
  t.append(b);
  if (enMarcha) {
    const donde = enMarcha.barrio ? ` en ${enMarcha.barrio}` : "";
    const avance = crear("progress");
    avance.max = obra.cuotas;
    avance.value = enMarcha.cuotasPagadas;
    avance.setAttribute("aria-label", `Avance de ${obra.nombre}`);
    t.append(crear("p", `En marcha${donde}: cuota ${enMarcha.cuotasPagadas} de ${obra.cuotas} pagada.`, "estado"), avance);
  }
  if (desplegada) t.append(detalle(e, obra, ctx));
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

export function seccionDeObras(e: Estado, ctx: Contexto) {
  if (eligiendoCuadras()) return panelDeCuadras(e, ctx);
  const seccion = crear("section", "", "obras");
  const visibles = obras.filter((o) => !o.retirada || e.obras.some((x) => x.obraId === o.id));
  const andando = (o: Obra) => e.obras.some((x) => x.obraId === o.id && !x.terminada);
  const marcha = [
    ...visibles.filter(andando).map((o) => fila(e, o, ctx)),
    ...resueltos(e.reclamos).map((r) => reclamoEnMarcha(e, r, ctx)),
  ];
  seccion.append(crear("h2", "Obras"));
  if (marcha.length) seccion.append(crear("h3", "En marcha", "grupo"), ...marcha, crear("h3", "Para empezar", "grupo"));
  seccion.append(
    ctx.lugar,
    tarjetaDeCuadras(e, ctx),
    ...visibles.filter((o) => !andando(o)).map((o) => fila(e, o, ctx)),
    mantenimiento(e, ctx),
  );
  return seccion;
}
