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
import {
  ajusteDeAreas,
  areas,
  castigoPorSubas,
  hayRebajaEn,
  haySubaEn,
  nivelDe,
  pasosDe,
  proyectoVigente,
  tasas,
  valorCon,
} from "../core/areas";
import { factorDePrecios, prestamoDe } from "../core/caja";
import { bienesDe, direccionDe, personalDe } from "../core/municipio";
import { config } from "../core/config";
import { impedimentoDeOrdenanza, negociar, nombreDeOrdenanza } from "../core/juego";
import { buscarObra, cuotaDe } from "../core/obras";
import { obras, partidos, type Concejal, type Estado, type Ordenanza, type PartidoId, type Resultado } from "../core/tipos";
import { bancas, boton, crear, plata } from "./dom";

export const ORDENANZAS: Ordenanza[] = [
  { tipo: "presupuesto", suba: false },
  { tipo: "prestamo" },
  { tipo: "concesion" },
  { tipo: "tramites" },
  { tipo: "concesionServicio", servicio: "emsu-residuos-e-higiene-emhsu" },
  { tipo: "concesionServicio", servicio: "emsu-transporte-urbano-emtu" },
  { tipo: "secretarias" },
  ...obras.filter((o) => o.grande && !o.retirada).map((o) => ({ tipo: "obra", obraId: o.id }) as const),
];

/** La mayoría que pide cada ordenanza, con su artículo de la Ley 1597. */
function textoDeRegla(estado: Estado, ordenanza: Ordenanza, regla: Regla): string {
  if (regla === "simple") {
    return "Mayoría simple (art. 33). Si hay empate dos veces, decide quien preside (art. 58 inc. 3).";
  }
  if (regla === "dosTercios") {
    const articulo = ordenanza.tipo === "prestamo" ? "85" : "100";
    return `Pide dos tercios del Concejo, ${votosNecesarios(regla)} votos (art. ${articulo}).`;
  }
  let articulo = ordenanza.tipo === "obra" || ordenanza.tipo === "concesionServicio" ? "33" : "110";
  if (ordenanza.tipo === "presupuesto" && hayRebajaEn(estado, proyectoVigente(estado))) articulo = "111";
  return `Pide mayoría absoluta, ${votosNecesarios(regla)} votos (art. ${articulo}).`;
}

export interface AccionesDeConcejo {
  elegir(clave: string): void;
  votar(ordenanza: Ordenanza, compeler: boolean): void;
  aplicar(resultado: Resultado): void;
  redibujar(): void;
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
        .filter((t) => Math.abs(proyecto.tasas[t.id] - pasosDe(estado, t.id)) > 1e-6)
        .map((t) => `${t.nombre}: ${Math.round(valorCon(t, proyecto.tasas[t.id]) * 100)}% del valor de 2027.`),
    ];
    const gasto = ajusteDeAreas(proyecto.areas, estado) - ajusteDeAreas(estado.areas, estado);
    if (cambios.length && Math.abs(gasto) >= 1) {
      cambios.push(`El gasto por mes ${gasto < 0 ? "baja" : "sube"} ${plata(Math.round(Math.abs(gasto)))}.`);
    }
    if (!ordenanza.suba) {
      return cambios.length
        ? [
            "Proyecto armado en Presupuesto:",
            ...cambios,
            ...(haySubaEn(estado, proyecto)
              ? [`Al aprobarlo la aprobación baja ${castigoPorSubas(estado, proyecto)} por las subas.`]
              : []),
          ]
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
  if (ordenanza.tipo === "secretarias") {
    return [
      "Desarrollo Social y Cultura pasan a ser una sola secretaría. Las fija una ordenanza (7021/2024, art. 1).",
      "Se saca el cargo de secretario de Cultura. Las direcciones siguen.",
    ];
  }
  if (ordenanza.tipo === "concesionServicio") {
    const { costo, personalQuePasa, mesesDeLicitacion } = config.municipio.concesion;
    const { mesesDeDisponibilidad, mesesDeIndemnizacion } = config.municipio;
    const d = direccionDe(ordenanza.servicio)!;
    const hoy = factorDePrecios(estado.mes);
    const actual = (personalDe(d) + bienesDe(d)) * hoy;
    return [
      `Hoy cuesta unos ${plata(Math.round(actual))} por mes. Con licitación y contralor (Ley 1597, arts. 90 y 94).`,
      `Desde el mes ${mesesDeLicitacion} se le paga a la empresa ${plata(Math.round(actual * costo))} por mes.`,
      `Pasa a la empresa el ${personalQuePasa * 100}% del personal. El resto sigue cobrando ${mesesDeDisponibilidad} ` +
        `meses y después se le pagan ${mesesDeIndemnizacion} meses de indemnización (Ley 643, arts. 46 a 48).`,
      "Sube el conflicto gremial. Los montos son ficticios.",
    ];
  }
  if (ordenanza.tipo === "tramites") {
    const { costo, mesesHastaQueRinde, aprobacion } = config.tramites;
    return [
      "Unificar pedidos, sacar papeles repetidos, poner plazos y permitir el trámite digital.",
      `Cuesta ${plata(costo)} una vez. +${aprobacion} al aprobarla.`,
      `Desde los ${mesesHastaQueRinde} meses hay más aperturas y obras, y las bajas de tasas se sienten antes.`,
      "Regla del juego: se trata como ordenanza. Los efectos son ficticios.",
    ];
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

/** Bloque desplegado con "Ver concejales". */
let bloqueAbierto: PartidoId | undefined;

export function seccionDeConcejo(estado: Estado, elegida: string, acciones: AccionesDeConcejo) {
  const seccion = crear("section", "", "concejo");
  const ordenanza = ORDENANZAS.find((o) => claveDe(o) === elegida) ?? ORDENANZAS[0];
  const clave = claveDe(ordenanza);
  const regla = reglaDe(ordenanza, estado);
  const impedimento = impedimentoDeOrdenanza(estado, ordenanza);
  const { votos, aprobada, sinQuorum } = votar(estado, ordenanza);
  const aFavor = votos.filter((v) => v.aFavor).length;
  const votoDe = (id: string) => votos.find((v) => v.concejalId === id)!.aFavor;

  const lista = crear("div", "", "ordenanzas");
  lista.append(crear("h2", "Concejo"));
  for (const o of ORDENANZAS) {
    const b = boton(nombreDeOrdenanza(o), () => acciones.elegir(claveDe(o)), "", `ordenanza:${claveDe(o)}`);
    b.setAttribute("aria-pressed", String(claveDe(o) === clave));
    lista.append(b);
  }

  const detalle = crear("div", "", "votacion");
  detalle.append(crear("h3", nombreDeOrdenanza(ordenanza)));
  if (impedimento) {
    detalle.append(crear("p", impedimento, "estado"));
  } else {
    const faltan = aprobada ? 0 : Math.max(1, votosNecesarios(regla) - aFavor);
    const nota = faltan
      ? `${faltan === 1 ? "Falta" : "Faltan"} ${faltan} para aprobarla`
      : "Alcanza para aprobarla";
    const cuenta = crear("p", "", "cuenta-de-votos");
    cuenta.append(crear("strong", `${aFavor} a favor`), crear("span", nota, faltan ? "baja" : "sube"));
    detalle.append(cuenta);
  }
  detalle.append(crear("p", textoDeRegla(estado, ordenanza, regla), "suave"));
  detalle.append(...detalleDe(estado, ordenanza).map((l) => crear("p", l)));

  // Las bancas se pintan por voto, no por partido: llena, a favor; vacía, en contra.
  const bancasDelConcejo = crear("div", "", "bancas-del-concejo");
  bancasDelConcejo.setAttribute("role", "img");
  bancasDelConcejo.setAttribute(
    "aria-label",
    impedimento
      ? `${estado.concejo.length} bancas, sin votación abierta`
      : `${aFavor} bancas a favor y ${votos.length - aFavor} en contra`,
  );
  const orden = [...votos].sort((a, b) => Number(b.aFavor) - Number(a.aFavor));
  bancasDelConcejo.append(
    ...orden.map((v) => {
      const banca = crear("span", impedimento ? "" : v.aFavor ? "✓" : "✗");
      banca.className = impedimento ? "sin-voto" : v.aFavor ? "si" : "no";
      return banca;
    }),
  );
  detalle.append(bancasDelConcejo);

  if (!impedimento) {
    if (sinQuorum) {
      detalle.append(
        crear(
          "p",
          `Sin quórum: la oposición no baja al recinto y hacen falta ${QUORUM} para sesionar. ` +
            "Podés compeler su asistencia (art. 51) o sumar uno de sus votos.",
          "aviso",
        ),
      );
    }
    const texto = sinQuorum ? "Compeler la asistencia y votar" : "Llevar a votación";
    detalle.append(boton(texto, () => acciones.votar(ordenanza, sinQuorum), "principal", "votar"));
  }

  const disponibles = obras.filter(
    (o) =>
      !o.grande &&
      !o.ciudad &&
      !estado.obras.some((x) => x.obraId === o.id && !x.terminada) &&
      !estado.compromisos.some((c) => c.obraId === o.id),
  );
  const enRiesgo = (c: Concejal) =>
    estado.aliados.includes(c.id) && estado.lealtades[c.id] < config.aliados.aviso;

  function filaDeConcejal(c: Concejal) {
    const aFavorDe = votoDe(c.id);
    const fila = crear("article", "", "concejal");
    fila.dataset.concejal = c.id;
    fila.append(
      crear("strong", c.id === estado.preside ? `${c.nombre} (preside)` : c.nombre),
      crear("p", `Le importa: ${c.interes}. Lealtad: ${estado.lealtades[c.id]}.`),
    );
    if (!impedimento) fila.append(crear("p", aFavorDe ? "✓ A favor" : "✗ En contra", aFavorDe ? "a-favor" : "en-contra"));
    const pide = obrasPorVoto(c, estado);
    const libre = disponibles.length >= pide && !estado.compromisos.some((x) => x.concejalId === c.id);
    const aliado = estado.aliados.includes(c.id);
    if (aliado) {
      fila.append(crear("p", enRiesgo(c) ? "Aliado: se puede ir." : "Aliado.", enRiesgo(c) ? "aviso" : "estado"));
    }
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
          () => acciones.aplicar(negociar(estado, c.id, selectores.map((s) => s.value), para)),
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
    return fila;
  }

  const bloques = crear("div", "", "bloques");
  for (const partido of partidos) {
    const bloque = estado.concejo.filter((x) => x.partido === partido.id);
    if (bloque.length === 0) continue;
    const abierto = bloqueAbierto === partido.id;
    const aliados = bloque.filter((c) => estado.aliados.includes(c.id)).length;
    const pasados = bloque.filter((c) => estado.pasados.includes(c.id)).length;
    const lado =
      partido.id === "lla" ? ", tu bloque" : aliados ? ", aliado" : partido.id === "pj" || pasados ? ", oposición" : "";
    const si = bloque.filter((c) => votoDe(c.id)).length;
    const voto = impedimento
      ? ""
      : si === bloque.length
        ? "A favor"
        : si === 0
          ? "En contra"
          : `${si} de ${bloque.length} a favor`;
    const fila = crear("div", "", "bloque");
    const nombre = crear("div");
    nombre.append(crear("strong", `${partido.nombre}${lado}`), crear("p", bancas(bloque.length), "suave"));
    if (bloque.some(enRiesgo)) nombre.append(crear("p", "Alguien se puede ir.", "aviso"));
    const ver = boton(
      abierto ? "Ocultar" : "Ver concejales",
      () => {
        bloqueAbierto = abierto ? undefined : partido.id;
        acciones.redibujar();
      },
      "",
      `bloque:${partido.id}`,
    );
    ver.setAttribute("aria-expanded", String(abierto));
    ver.setAttribute("aria-label", `${abierto ? "Ocultar" : "Ver concejales"}: ${partido.nombre}`);
    fila.append(nombre, crear("b", voto, si === bloque.length ? "a-favor" : "en-contra"), ver);
    bloques.append(fila);
    if (abierto) bloques.append(...bloque.map(filaDeConcejal));
  }
  detalle.append(bloques);

  if (estado.compromisos.length > 0) {
    const promesas = crear("ul");
    for (const c of estado.compromisos) {
      const quien = estado.concejo.find((x) => x.id === c.concejalId)!.nombre;
      const plazo = c.cumplido
        ? "cumplida, falta votar"
        : `empezala antes de cerrar el mes ${Math.min(c.venceMes, config.mesesDeMandato)}`;
      promesas.append(crear("li", `${quien}: ${buscarObra(c.obraId)!.nombre} (${plazo}).`));
    }
    const caja = crear("div", "", "promesas");
    caja.append(crear("h3", "Tus promesas"), promesas);
    detalle.append(caja);
  }

  const columnas = crear("div", "", "columnas");
  columnas.append(lista, detalle);
  seccion.append(columnas);
  return seccion;
}
