/** Sección Municipio: organigrama, cargos y planta. */
import { factorDePrecios } from "../core/caja";
import { config } from "../core/config";
import {
  ahorros,
  aliadoDe,
  ahorroDe,
  cargos,
  cerrarDireccion,
  congelarVacantes,
  costoDeRetiros,
  enPie,
  estaRemovido,
  fusionar,
  municipioDe,
  nombrar,
  noRenovarTemporarios,
  perdidaPorServicios,
  personalTotal,
  remover,
  retirosVoluntarios,
  sePuedeCerrar,
  unidades,
  type Direccion,
  type Unidad,
} from "../core/municipio";
import { partidos, type Estado } from "../core/tipos";
import funciones from "../data/funciones.json";
import type { Contexto } from "./contexto";
import { boton, crear, plata } from "./dom";
import { gastoTotal, porAnioYMes, porMesYAnio, textoDelArea } from "./gasto";

let abierta: string | undefined;
let porCerrar: string | undefined;

const queHace = (de: Record<string, string>, id: string) => (de[id] ? [crear("p", de[id], "que-hace")] : []);

function medida(texto: string, detalle: string, hecha: boolean, nombre: string, hacer: () => void) {
  const caja = crear("article", "", "medida-de-planta");
  caja.append(crear("h4", texto), crear("p", detalle, "suave"));
  if (hecha) caja.append(crear("p", "Hecho.", "estado"));
  else caja.append(boton(nombre, hacer, "", `planta:${texto}`));
  return caja;
}

function planta(e: Estado, ctx: Contexto) {
  const m = municipioDe(e);
  const c = config.municipio;
  const hoy = factorDePrecios(e.mes);
  const caja = crear("section", "", "planta");
  caja.append(
    crear("h3", "Planta"),
    medida(
      "Contratos temporarios",
      `No renovarlos ahorra ya ${porMesYAnio(personalTotal() * c.temporariosDeTodaLaPlanta * hoy)}. ` +
        "Conflicto gremial medio.",
      m.temporarios !== undefined,
      "No renovar",
      () => ctx.aplicar(noRenovarTemporarios(e)),
    ),
    medida(
      "Vacantes y jubilaciones",
      `Congelarlas ahorra de a poco, hasta ${porMesYAnio(personalTotal() * c.congelarMaximo * hoy)}. ` +
        "Conflicto bajo.",
      m.congelado !== undefined,
      "Congelar",
      () => ctx.aplicar(congelarVacantes(e)),
    ),
    medida(
      "Retiros voluntarios",
      `Cuestan ${plata(Number(costoDeRetiros().toFixed(1)))} al ofrecerlos y después ahorran ` +
        `${porMesYAnio(personalTotal() * c.retiros * hoy)}.`,
      m.retiros !== undefined,
      "Ofrecer retiros",
      () => ctx.aplicar(retirosVoluntarios(e)),
    ),
    crear(
      "p",
      "Echar a un empleado de planta confirmado sin causa no es una opción: tiene estabilidad " +
        "(Ley 643, art. 45, que rige en el municipio por la Ordenanza 53/1984).",
      "suave",
    ),
  );
  return caja;
}

function filaDeCargo(e: Estado, ctx: Contexto, id: string) {
  const c = cargos.find((x) => x.id === id)!;
  const fuera = estaRemovido(e, id);
  const fila = crear("li", "", "cargo");
  const texto = crear("span", c.nombre);
  const notas: string[] = [];
  if (!c.removible) notas.push("no se puede remover");
  else {
    notas.push(porMesYAnio(ahorroDe(c) * factorDePrecios(e.mes)));
    if (c.deCarrera) notas.push("de carrera: vuelve a su puesto y se ahorra la diferencia");
    const partido = aliadoDe(e, c);
    if (partido) notas.push(`de ${partidos.find((p) => p.id === partido)!.nombre}, aliado`);
  }
  if (fuera) notas.push("vacante");
  texto.append(crear("small", notas.join(" · ")));
  fila.append(texto);
  if (c.removible && (!c.direccion || enPie(e, c.direccion))) {
    const b = boton(
      fuera ? "Cubrir" : "Sacar",
      () => ctx.aplicar(fuera ? nombrar(e, id) : remover(e, [id])),
      "",
      `cargo:${id}`,
    );
    b.setAttribute("aria-label", `${fuera ? "Cubrir" : "Sacar"}: ${c.nombre}`);
    fila.append(b);
  }
  return fila;
}

function filaDeDireccion(e: Estado, ctx: Contexto, u: Unidad, d: Direccion) {
  const m = municipioDe(e);
  const caja = crear("article", "", "direccion");
  caja.append(
    crear("h4", d.nombre),
    ...queHace(funciones.direcciones, d.id),
    crear("p", `${porAnioYMes(d.gasto)}, presupuestado.`, "suave"),
  );
  const nombreDe = (id: string) => u.direcciones.find((x) => x.id === id)!.nombre;
  if (m.cierres[d.id] !== undefined) {
    const meses = config.municipio.mesesDeDisponibilidad - (e.mes - m.cierres[d.id]);
    caja.append(
      crear(
        "p",
        meses > 0 ? `Cerrada. Los confirmados cobran ${meses} meses más.` : "Cerrada.",
        "estado",
      ),
    );
    return caja;
  }
  if (m.fusiones[d.id]) {
    caja.append(crear("p", `Fusionada con ${nombreDe(m.fusiones[d.id])}.`, "estado"));
    return caja;
  }
  if (m.concesiones[d.id] !== undefined) {
    caja.append(crear("p", "Concesionado.", "estado"));
    return caja;
  }
  const propios = cargos.filter((c) => c.direccion === d.id);
  if (propios.length > 0) {
    const lista = crear("ul", "", "cargos");
    lista.append(...propios.map((c) => filaDeCargo(e, ctx, c.id)));
    caja.append(lista);
  }
  if (u.id === "emsu" && /residuos|transporte/.test(d.id)) {
    caja.append(
      boton("Tratar la concesión en el Concejo", () => ctx.verConcejo(`concesionServicio:${d.id}`), "", `concesion:${d.id}`),
    );
  }
  if (!sePuedeCerrar(d)) return caja;

  const otras = u.direcciones.filter((x) => x.id !== d.id && sePuedeCerrar(x) && enPie(e, x.id));
  if (otras.length > 0) {
    const destino = crear("select");
    destino.setAttribute("aria-label", `Fusionar ${d.nombre} con`);
    destino.append(...otras.map((x) => new Option(`Fusionar con ${x.nombre}`, x.id)));
    caja.append(
      destino,
      boton("Fusionar", () => ctx.aplicar(fusionar(e, d.id, destino.value)), "", `fusionar:${d.id}`),
    );
  }
  if (porCerrar === d.id) {
    caja.append(
      crear(
        "p",
        "Si la cerrás, los temporarios cesan ya; los confirmados siguen cobrando hasta 24 meses, salvo que se los " +
          "reubique (fusionando), y después cesan con indemnización (Ley 643, arts. 46 a 48). Hay más reclamos " +
          "y conflicto gremial.",
        "aviso",
      ),
      boton(
        "Confirmar el cierre",
        () => {
          porCerrar = undefined;
          ctx.aplicar(cerrarDireccion(e, d.id));
        },
        "principal",
        `confirmar:${d.id}`,
      ),
    );
  } else {
    caja.append(
      boton(
        "Cerrar el área",
        () => {
          porCerrar = d.id;
          ctx.dibujar();
        },
        "",
        `cerrar-area:${d.id}`,
      ),
    );
  }
  return caja;
}

function unidad(e: Estado, ctx: Contexto, u: Unidad) {
  const caja = crear("div", "", "unidad");
  const mios = cargos.filter((c) => c.unidad === u.id);
  const vacantes = mios.filter((c) => estaRemovido(e, c.id)).length;
  const abierto = abierta === u.id;
  const cabeza = boton(
    "",
    () => {
      abierta = abierto ? undefined : u.id;
      porCerrar = undefined;
      ctx.dibujar();
    },
    "",
    `unidad:${u.id}`,
  );
  cabeza.setAttribute("aria-expanded", String(abierto));
  const resumen =
    u.id === "concejo"
      ? "No depende de vos"
      : [`${mios.length} cargos`, vacantes ? `${vacantes} vacantes` : ""].filter(Boolean).join(", ");
  cabeza.append(crear("strong", u.nombre), crear("span", `${porAnioYMes(u.gasto)} · ${resumen}`));
  caja.append(cabeza);
  if (!abierto) return caja;

  const adentro = crear("div", "", "adentro");
  adentro.append(...queHace(funciones.areas, u.id), ...textoDelArea(u.id).map((t) => crear("p", t, "del-area")));
  if (u.id === "concejo") {
    adentro.append(crear("p", "El Concejo es otro poder: lo que gasta no lo decide el intendente."));
  }
  const sinDireccion = mios.filter((c) => !c.direccion);
  if (sinDireccion.length > 0) {
    const lista = crear("ul", "", "cargos");
    lista.append(...sinDireccion.map((c) => filaDeCargo(e, ctx, c.id)));
    adentro.append(lista);
  }
  const libres = mios.filter((c) => c.removible && !estaRemovido(e, c.id));
  if (libres.length > 1) {
    adentro.append(
      boton(
        `Sacar a los ${libres.length} funcionarios del área`,
        () => ctx.aplicar(remover(e, libres.map((c) => c.id))),
        "",
        `grupo:${u.id}`,
      ),
    );
  }
  for (const d of u.direcciones) {
    if (d.id === "hacienda-tesoreria-general") {
      adentro.append(
        crear(
          "p",
          `Gasto de personal centralizado (Tesorería General): ${porAnioYMes(d.gasto)}. ` +
            "Puede incluir personal de toda la municipalidad: no se recorta.",
          "estado",
        ),
      );
    } else if (d.nombre !== "Secretaría") adentro.append(filaDeDireccion(e, ctx, u, d));
  }
  caja.append(adentro);
  return caja;
}

export function seccionDeMunicipio(e: Estado, ctx: Contexto) {
  const seccion = crear("section", "", "municipio");
  const m = municipioDe(e);
  const total = ahorros(e);
  const ahorro = (total.personal + total.resto) * factorDePrecios(e.mes);
  const resumen = crear("p", "", "saldo");
  resumen.append(
    crear("span", ahorro >= 0 ? "La estructura gasta menos, por mes" : "La estructura gasta más, por mes"),
    crear("strong", plata(Number(Math.abs(ahorro).toFixed(1))), ahorro >= 0 ? "sube" : "baja"),
    crear("span", `${plata(Number((Math.abs(ahorro) * 12).toFixed(1)))} por año`, "despues"),
  );
  const perdida = perdidaPorServicios(e);
  seccion.append(
    crear("h2", "Municipio"),
    resumen,
    ...(perdida
      ? [crear("p", `Los servicios atienden peor: perdés ${perdida} de aprobación por mes.`, "aviso")]
      : []),
    crear(
      "p",
      `Conflicto gremial: ${m.conflicto} de 100.` +
        (m.paro > 0 ? " Hay paro: los arreglos están frenados." : "") +
        (m.conflicto > config.municipio.conflicto.paroDesde && m.paro === 0 ? " Puede haber paro." : ""),
      m.conflicto > config.municipio.conflicto.paroDesde || m.paro > 0 ? "aviso" : "estado",
    ),
    planta(e, ctx),
    crear("h3", "Estructura"),
    crear("p", `Todo el municipio, Presupuesto 2027: ${porAnioYMes(gastoTotal)}.`, "estado"),
    crear("p", "Intendente: vos. Los cargos los ponés y sacás vos, sin Concejo (Ley 1597, art. 67 inc. 14).", "intendente"),
    ...unidades.map((u) => unidad(e, ctx, u)),
    boton(
      m.secretarias === undefined ? "Unificar dos secretarías (va al Concejo)" : "Ya son cuatro secretarías",
      () => ctx.verConcejo("secretarias"),
      "",
      "secretarias",
    ),
    crear(
      "p",
      "Gasto y cargos: Presupuesto 2027 (Ordenanza 7283/2026). Sueldos, reparto de cargos, ahorros y conflicto " +
        "son ficticios. Qué hace cada área es un resumen del juego, no el texto de la Ordenanza 7021/2024.",
      "suave",
    ),
  );
  return seccion;
}
