/** Sección Reclamos. */
import { config } from "../core/config";
import { derivarReclamo, patearReclamo, rechazarReclamo, resolverReclamo } from "../core/juego";
import { costoDe, plantillaDe, puedeDerivar, puedePatear } from "../core/reclamos";
import type { Estado, Reclamo, Resultado } from "../core/tipos";
import type { Contexto } from "./contexto";
import { boton, crear, meses, plata } from "./dom";
import { claveDeReclamo } from "./marcadores";

const GRAVEDAD = { nuevo: "Nuevo", grave: "Grave", protesta: "Protesta" };
const ORIGEN = {
  hecho: "Hecho informado",
  reclamo: "Reclamo vecinal",
  plan: "Obra anunciada",
  trabajo: "Trabajo municipal informado",
  opinion: "Postura de dos bloques del Concejo",
};

export function seccionDeReclamos(e: Estado, ctx: Contexto) {
  function tarjeta(e: Estado, r: Reclamo) {
    const p = plantillaDe(r);
    const marcado = ctx.elegido === claveDeReclamo(r) ? " elegido" : "";
    const t = crear("article", "", `reclamo ${r.gravedad}${marcado}`);
    t.dataset.reclamo = String(r.id);
    let lugar: HTMLElement;
    if (ctx.mapa.barrios.includes(r.barrio)) {
      lugar = boton(`📍 ${r.barrio}`, () => ctx.verMarcador(claveDeReclamo(r), r.barrio), "enlace");
      lugar.dataset.foco = `ver:${r.id}`;
    } else {
      lugar = crear("p", `${r.barrio} (sin ubicación en el mapa)`);
    }
    t.append(
      crear("h3", `${p.icono} ${p.titulo}`),
      lugar,
      crear("p", p.descripcion),
      crear("p", `Le toca a: ${p.responsable}.`),
      crear("p", `${ORIGEN[p.base]} en ${p.anio}.`, "origen"),
    );
    if (r.arreglo) {
      const que = r.derivado && r.arreglo.gestion ? "En la Provincia" : "En obra";
      t.append(crear("p", `${que}: falta ${meses(r.arreglo.mesesRestantes)}.`, "estado"));
      return t;
    }
    if (r.volvio) {
      const porque = r.pateado ? "lo habías pateado." : "el parche no aguantó.";
      t.append(crear("p", `Volvió: ${porque}`, "estado"));
    }
    if (r.gravedad !== "nuevo") t.append(crear("p", GRAVEDAD[r.gravedad], "estado"));
    for (const o of p.opciones) {
      const plazo = o.vuelveEn
        ? `parche: vuelve en ${meses(o.vuelveEn)}`
        : o.meses === 0
          ? "en el acto"
          : meses(o.meses) + (o.gestion ? ", puede fallar" : "");
      const efecto = o.aprobacion < 0 ? `−${-o.aprobacion}` : `+${o.aprobacion}`;
      const opcion = boton(
        `${o.texto} · ${plata(costoDe(o, r, e.mes))} · ${efecto} · ${plazo}`,
        () => ctx.aplicar(resolverReclamo(e, r.id, o.id)),
      );
      opcion.dataset.foco = `opcion:${r.id}:${o.id}`;
      t.append(opcion);
    }
    t.append(otrasSalidas(e, r));
    return t;
  }

  /** Lo que se puede hacer sin arreglarlo. Cada salida explica qué pasa antes de confirmarla. */
  function otrasSalidas(e: Estado, r: Reclamo) {
    const { rechazar, patear, derivar } = config.salidas;
    const caja = crear("details", "", "salidas");
    caja.append(crear("summary", "Otras salidas"));
    const porMes = config.reclamos.castigo[r.gravedad];
    const empeora = r.gravedad === "protesta" ? "" : " y empeora";
    caja.append(crear("p", `Si no hacés nada: −${porMes} de aprobación por mes${empeora}.`));
    const sumar = (explicacion: string, nombre: string, hacer: () => Resultado) => {
      const b = boton(nombre, () => ctx.aplicar(hacer()));
      b.dataset.foco = `salida:${r.id}:${nombre}`;
      caja.append(crear("p", explicacion), b);
    };
    const p = plantillaDe(r);
    const repite = p.porTemporal || p.porCalendario;
    sumar(
      `Rechazar: se cierra sin gastar${repite ? ", aunque puede repetirse" : " y no vuelve"}. ` +
        `Aprobación −${rechazar[r.gravedad]} ahora.`,
      "Rechazar",
      () => rechazarReclamo(e, r.id),
    );
    if (puedePatear(r)) {
      const caro = Math.round((patear.recargo - 1) * 100);
      const peor = r.gravedad === "protesta" ? "" : "más grave y ";
      sumar(
        `Patear: desaparece ${meses(patear.meses)} y vuelve ${peor}${caro}% más caro. Una sola vez.`,
        "Patear",
        () => patearReclamo(e, r.id),
      );
    }
    if (puedeDerivar(r)) {
      sumar(
        `Derivar a la Provincia: gratis, aprobación −${derivar.aprobacion}. A los ` +
          `${meses(derivar.meses)} se resuelve ${derivar.exito * 10} de cada 10 veces; si no, vuelve.`,
        "Derivar",
        () => derivarReclamo(e, r.id),
      );
    }
    return caja;
  }

  const seccion = crear("section", "", "reclamos");
  seccion.append(...e.reclamos.map((r) => tarjeta(e, r)));
  return seccion;
}
