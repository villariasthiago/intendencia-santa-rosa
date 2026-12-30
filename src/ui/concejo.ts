/** Pestaña del Concejo: ordenanzas, intención de voto y negociación. */
import {
  claveDe,
  obrasPorVoto,
  reglaDe,
  votar,
  QUORUM,
  votosNecesarios,
  type Regla,
} from "../core/concejo";
import { ajusteDeAreas, areas, proyectoVigente, tasas, pasosDe, nivelDe } from "../core/areas";
import { prestamoDe } from "../core/caja";
import { config } from "../core/config";
import { impedimentoDeOrdenanza, negociar, nombreDeOrdenanza } from "../core/juego";
import { buscarObra, cuotaDe } from "../core/obras";
import { obras, partidos, type Estado, type Ordenanza, type Resultado } from "../core/tipos";
import { bancas, boton, crear, plata } from "./dom";

export const ORDENANZAS: Ordenanza[] = [
  { tipo: "presupuesto", suba: false },
  { tipo: "presupuesto", suba: true },
  { tipo: "prestamo" },
  { tipo: "concesion" },
  ...obras.filter((o) => o.grande).map((o) => ({ tipo: "obra", obraId: o.id }) as const),
];

const REGLAS: Record<Regla, string> = {
  simple: "Mayoría simple. Si hay empate dos veces, decide quien preside.",
  absoluta: `Pide mayoría absoluta: ${votosNecesarios("absoluta")} votos.`,
  dosTercios: `Pide dos tercios del Concejo: ${votosNecesarios("dosTercios")} votos.`,
};

export interface AccionesDeConcejo {
  elegir(clave: string): void;
  votar(ordenanza: Ordenanza, compeler: boolean): void;
  aplicar(resultado: Resultado): void;
}

function detalleDe(estado: Estado, ordenanza: Ordenanza): string[] {
  if (ordenanza.tipo === "presupuesto") {
    const { suba, aprobacion, maximoDeSubas } = config.tasas;
    const proyecto = proyectoVigente(estado);
    const cambios = [
      ...areas
        .filter((a) => !a.fija && Math.abs(proyecto.areas[a.id] - nivelDe(estado, a.id)) > 0.001)
        .map((a) => `${a.nombre}: ${Math.round(proyecto.areas[a.id] * 100)}% sobre 2027.`),
      ...tasas
        .filter((t) => proyecto.tasas[t.id] !== pasosDe(estado, t.id))
        .map((t) =>
          t.pasos === 1
            ? `${t.nombre}: ${proyecto.tasas[t.id] ? "se elimina" : "vuelve a cobrarse"}.`
            : `${t.nombre}: ${proyecto.tasas[t.id] * 10}% menos.`,
        ),
    ];
    const gasto = ajusteDeAreas(proyecto.areas) - ajusteDeAreas(estado.areas);
    if (cambios.length && Math.abs(gasto) >= 1) {
      cambios.push(`El gasto por mes ${gasto < 0 ? "baja" : "sube"} ${plata(Math.round(Math.abs(gasto)))}.`);
    }
    if (!ordenanza.suba) {
      return cambios.length
        ? ["Proyecto armado en la pestaña Presupuesto:", ...cambios]
        : ["Las tasas del año que viene siguen al día con la inflación."];
    }
    return [
      ...cambios,
      `Las tasas suben ${suba * 100}% desde enero y la aprobación baja ${-aprobacion} al aprobarlo.`,
      `Subidas hechas: ${estado.subasDeTasas} de ${maximoDeSubas}.`,
    ];
  }
  if (ordenanza.tipo === "prestamo") {
    const { cuotas } = config.prestamo;
    const { monto, cuota } = prestamoDe(estado.mes);
    return [`Entran ${plata(monto)} y se devuelven en ${cuotas} cuotas de ${plata(cuota)}.`];
  }
  if (ordenanza.tipo === "concesion") {
    const { canon, mesesDeLicitacion, aprobacion } = config.concesion;
    return [
      "Privados explotan la gastronomía y los servicios de la Laguna y el Parque Lineal.",
      `Canon de ${plata(canon)} por mes, ya descontado el control, desde ${mesesDeLicitacion} meses después.`,
      `+${aprobacion} al aprobarla. Uso de inmuebles municipales: dos tercios (Ley 1597, art. 100).`,
    ];
  }
  const obra = buscarObra(ordenanza.obraId)!;
  const lineas = [
    `${obra.cuotas} cuotas de ${plata(cuotaDe(obra.id, estado.mes, estado.fondosProvinciales))}. +${obra.aprobacion} al terminar.`,
    `Al terminar no aparecen más reclamos de: ${obra.resuelve.join(" y ")}.`,
  ];
  const yaEsta = estado.obras.some((o) => o.obraId === obra.id);
  if (!yaEsta && estado.mes + obra.cuotas - 1 > config.mesesDeMandato) {
    lineas.push("Ojo: no llega a terminarse en tu mandato.");
  }
  return lineas;
}

export function seccionDeConcejo(estado: Estado, elegida: string, acciones: AccionesDeConcejo) {
  const seccion = crear("section", "", "concejo");
  const ordenanza = ORDENANZAS.find((o) => claveDe(o) === elegida) ?? ORDENANZAS[0];
  const clave = claveDe(ordenanza);
  const regla = reglaDe(ordenanza, estado);

  const lista = crear("div", "", "ordenanzas");
  for (const o of ORDENANZAS) {
    const b = boton(
      nombreDeOrdenanza(o),
      () => acciones.elegir(claveDe(o)),
      "opcion",
      `ordenanza:${claveDe(o)}`,
    );
    b.setAttribute("aria-pressed", String(claveDe(o) === clave));
    lista.append(b);
  }
  seccion.append(crear("h2", "Ordenanzas"), lista);
  seccion.append(...[...detalleDe(estado, ordenanza), REGLAS[regla]].map((l) => crear("p", l)));

  const impedimento = impedimentoDeOrdenanza(estado, ordenanza);
  const { votos, aprobada, sinQuorum } = votar(estado, ordenanza);
  const aFavor = votos.filter((v) => v.aFavor).length;
  const faltan = aprobada ? 0 : Math.max(1, votosNecesarios(regla) - aFavor);
  if (impedimento) {
    seccion.append(crear("p", impedimento, "estado"));
  } else {
    const cuenta = faltan
      ? `${faltan === 1 ? "Falta" : "Faltan"} ${faltan} para aprobarla.`
      : "Alcanza para aprobarla.";
    seccion.append(crear("p", `A favor: ${aFavor} de ${estado.concejo.length}. ${cuenta}`, "estado"));
    if (sinQuorum) {
      seccion.append(
        crear(
          "p",
          `Sin quórum: la oposición no baja al recinto y hacen falta ${QUORUM} para sesionar. ` +
            "Podés compeler su asistencia (Ley 1597, art. 51) o sumar uno de sus votos.",
          "aviso",
        ),
      );
    }
    const texto = sinQuorum ? "Compeler la asistencia y votar" : "Llevar a votación";
    seccion.append(boton(texto, () => acciones.votar(ordenanza, sinQuorum), "", "votar"));
  }

  if (estado.compromisos.length > 0) {
    const promesas = crear("ul");
    for (const c of estado.compromisos) {
      const quien = estado.concejo.find((x) => x.id === c.concejalId)!.nombre;
      const plazo = c.cumplido
        ? "cumplida, falta votar"
        : `empezala antes de cerrar el mes ${Math.min(c.venceMes, config.mesesDeMandato)}`;
      promesas.append(crear("li", `${quien}: ${buscarObra(c.obraId)!.nombre} (${plazo}).`));
    }
    seccion.append(crear("h3", "Tus promesas"), promesas);
  }

  const disponibles = obras.filter(
    (o) =>
      !o.grande &&
      !o.ciudad &&
      !estado.obras.some((x) => x.obraId === o.id && !x.terminada) &&
      !estado.compromisos.some((c) => c.obraId === o.id),
  );

  for (const partido of partidos) {
    const bloque = estado.concejo.filter((x) => x.partido === partido.id);
    if (bloque.length === 0) continue;
    const tuyo = partido.id === "lla" ? " (tu bloque)" : "";
    seccion.append(crear("h3", `${partido.nombre} · ${bancas(bloque.length)}${tuyo}`));
    for (const c of bloque) {
      const aFavorDe = votos.find((v) => v.concejalId === c.id)!.aFavor;
      const fila = crear("article", "", "concejal");
      fila.dataset.concejal = c.id;
      const voto = impedimento ? "" : aFavorDe ? "✔ A favor" : "✘ En contra";
      fila.append(
        crear(
          "strong",
          c.id === estado.preside ? `${c.nombre} (preside)` : c.nombre,
        ),
        crear("p", `Le importa: ${c.interes}. Lealtad: ${estado.lealtades[c.id]}.`),
        crear("p", voto, aFavorDe ? "a-favor" : "en-contra"),
      );
      const pide = obrasPorVoto(c, estado);
      const libre =
        disponibles.length >= pide && !estado.compromisos.some((x) => x.concejalId === c.id);
      const aliado = estado.aliados.includes(c.id);
      const enRiesgo = aliado && estado.lealtades[c.id] < config.aliados.aviso;
      if (aliado) fila.append(crear("p", enRiesgo ? "Aliado: se puede ir." : "Aliado.", "estado"));
      if (estado.pasados.includes(c.id)) fila.append(crear("p", "Se pasó a la oposición.", "estado"));
      const porElVoto = !impedimento && !aFavorDe;
      if (libre && (porElVoto || aliado)) {
        if (pide > 1) fila.append(crear("p", `Para darte el voto pide ${pide} obras.`));
        const selectores = Array.from({ length: pide }, (_, i) => {
          const selector = crear("select");
          selector.setAttribute("aria-label", `Obra ${i + 1} para prometerle a ${c.nombre}`);
          selector.append(...disponibles.map((o) => new Option(o.nombre, o.id)));
          selector.selectedIndex = i;
          return selector;
        });
        const prometer = (texto: string, para: Ordenanza | undefined, foco: string) =>
          boton(
            texto,
            () => {
              const elegidas = selectores.map((s) => s.value);
              acciones.aplicar(negociar(estado, c.id, elegidas, para));
            },
            "",
            `${foco}:${c.id}`,
          );
        fila.append(...selectores);
        if (porElVoto) fila.append(prometer("Prometer a cambio del voto", ordenanza, "prometer"));
        if (aliado) {
          const texto = `Prometer para que siga (+${config.aliados.lealtadPorCumplir} de lealtad)`;
          fila.append(prometer(texto, undefined, "sostener"));
        }
      }
      seccion.append(fila);
    }
  }
  return seccion;
}
