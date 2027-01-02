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
import { factorDePrecios } from "../core/caja";
import { bienesDe, direccionDe, personalDe } from "../core/municipio";
import { config } from "../core/config";
import { impedimentoDeOrdenanza, negociar, nombreDeOrdenanza } from "../core/juego";
import { buscarObra, cuotaDe } from "../core/obras";
import { obras, partidos, type Concejal, type Estado, type Ordenanza, type PartidoId, type Resultado } from "../core/tipos";
import { bancas, boton, crear, plata } from "./dom";
import { comoViene, cuentaDelPrestamo, explicacionDe, GRUPOS, grupoDe, ORDENANZAS, textoDelVoto } from "./ordenanzas";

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
  verConcejales(): void;
  armarPresupuesto(): void;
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
  // El préstamo se muestra con su tabla.
  if (ordenanza.tipo === "prestamo") return [];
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
let reglaAbierta = "";

const buscar = (clave: string) => ORDENANZAS.find((o) => claveDe(o) === clave) ?? ORDENANZAS[0];

/** Las ordenanzas en tres grupos, cada una con qué es y cómo viene. */
function listaDeOrdenanzas(estado: Estado, elegida: string | undefined, acciones: AccionesDeConcejo) {
  const lista = crear("div", "", "ordenanzas");
  lista.append(crear("h2", "Concejo"));
  const alianza = estado.concejo.filter((c) => c.partido === "lla" || estado.aliados.includes(c.id)).length;
  lista.append(crear("p", `Tu alianza tiene ${alianza} de ${estado.concejo.length} bancas.`, "suave"));
  for (const grupo of GRUPOS) {
    lista.append(crear("h3", grupo, "grupo"));
    for (const o of ORDENANZAS.filter((x) => grupoDe(x) === grupo)) {
      const { texto, alcanza } = comoViene(estado, o);
      const b = boton("", () => acciones.elegir(claveDe(o)), "fila-de-ordenanza", `ordenanza:${claveDe(o)}`);
      const nombre = crear("span", "", "texto");
      nombre.append(crear("strong", nombreDeOrdenanza(o)), crear("span", explicacionDe(o)));
      b.append(nombre, crear("small", texto, alcanza === undefined ? "suave" : alcanza ? "sube" : "baja"));
      if (elegida !== undefined) b.setAttribute("aria-pressed", String(claveDe(o) === elegida));
      lista.append(b);
    }
  }
  return lista;
}

/** "Llevar a votación", o compeler si la oposición no baja. */
export function botonDeVotar(estado: Estado, clave: string, acciones: AccionesDeConcejo) {
  const ordenanza = buscar(clave);
  if (impedimentoDeOrdenanza(estado, ordenanza)) return;
  const { aprobada, sinQuorum } = votar(estado, ordenanza);
  const texto = sinQuorum ? "Compeler la asistencia y votar" : "Llevar a votación";
  const b = boton(texto, () => acciones.votar(ordenanza, sinQuorum), "principal", "votar");
  if (!aprobada && !sinQuorum) b.append(crear("span", "Hoy no alcanza: se rechazaría"));
  return b;
}

function cuentaDeVotos(estado: Estado, ordenanza: Ordenanza) {
  const impedimento = impedimentoDeOrdenanza(estado, ordenanza);
  if (impedimento) return [crear("p", impedimento, "estado")];
  const { votos, sinQuorum } = votar(estado, ordenanza);
  const aFavor = votos.filter((v) => v.aFavor).length;
  const { texto, alcanza } = comoViene(estado, ordenanza);
  const cuenta = crear("p", "", "cuenta-de-votos");
  cuenta.append(crear("strong", `${aFavor} a favor`), crear("span", sinQuorum ? "Sin quórum" : texto, alcanza ? "sube" : "baja"));

  // Las bancas se pintan por voto, no por partido: llena, a favor; vacía, en contra.
  const bancasDelConcejo = crear("div", "", "bancas-del-concejo");
  bancasDelConcejo.setAttribute("role", "img");
  bancasDelConcejo.setAttribute("aria-label", `${aFavor} bancas a favor y ${votos.length - aFavor} en contra`);
  const orden = [...votos].sort((a, b) => Number(b.aFavor) - Number(a.aFavor));
  bancasDelConcejo.append(...orden.map((v) => crear("span", v.aFavor ? "✓" : "✗", v.aFavor ? "si" : "no")));

  const partes: HTMLElement[] = [cuenta, bancasDelConcejo];
  if (sinQuorum) {
    const motivo = `Sin quórum: la oposición no baja al recinto y hacen falta ${QUORUM} para sesionar. ` +
      "Podés compeler su asistencia (art. 51) o sumar uno de sus votos.";
    partes.push(crear("p", motivo, "aviso"));
  }
  return partes;
}

/** Qué es, qué entra y qué sale, y quién vota. */
function detalleDeOrdenanza(estado: Estado, ordenanza: Ordenanza, acciones: AccionesDeConcejo) {
  const clave = claveDe(ordenanza);
  const partes: HTMLElement[] = [
    crear("h3", nombreDeOrdenanza(ordenanza)),
    crear("p", explicacionDe(ordenanza), "que-es"),
  ];
  if (ordenanza.tipo === "prestamo") {
    const { monto, cuota, cuotas, total } = cuentaDelPrestamo(estado.mes);
    const tabla = crear("dl", "", "cuentas-del-prestamo");
    for (const [nombre, valor] of [
      ["Entra ahora", monto],
      [`Pagás por mes, ${cuotas} meses`, cuota],
      ["Devolvés en total", total],
    ] as const) {
      tabla.append(crear("dt", nombre), crear("dd", plata(valor)));
    }
    partes.push(tabla);
  } else {
    partes.push(...detalleDe(estado, ordenanza).map((l) => crear("p", l)));
  }
  if (ordenanza.tipo === "presupuesto") {
    partes.push(boton("Armarlo en Presupuesto", () => acciones.armarPresupuesto(), "", "armar"));
  }
  partes.push(...cuentaDeVotos(estado, ordenanza));

  const regla = crear("details", "", "regla");
  const titulo = crear("summary", "Ver la regla y su artículo");
  titulo.dataset.foco = "regla";
  regla.open = reglaAbierta === clave;
  regla.addEventListener("toggle", () => (reglaAbierta = regla.open ? clave : ""));
  regla.append(titulo, crear("p", textoDeRegla(estado, ordenanza, reglaDe(ordenanza, estado)), "suave"));
  partes.push(regla);
  return partes;
}

/** Quién vota qué, la negociación y las promesas. */
function concejales(estado: Estado, ordenanza: Ordenanza, acciones: AccionesDeConcejo) {
  const impedimento = impedimentoDeOrdenanza(estado, ordenanza);
  const { votos } = votar(estado, ordenanza);
  const votoDe = (id: string) => votos.find((v) => v.concejalId === id)!.aFavor;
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
    if (!impedimento) {
      fila.append(
        crear("p", aFavorDe ? "✓ A favor" : "✗ En contra", aFavorDe ? "a-favor" : "en-contra"),
        crear("p", textoDelVoto(c, estado, ordenanza), "suave cuenta-del-voto"),
      );
    }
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

  const partes: HTMLElement[] = [bloques];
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
    partes.push(caja);
  }
  return partes;
}

/** En compu, la lista y el detalle juntos; en el celular, tres pantallas. */
export function seccionDeConcejo(
  estado: Estado,
  elegida: string,
  acciones: AccionesDeConcejo,
  celular?: { detalle?: string; sub?: string },
) {
  const seccion = crear("section", "", "concejo");
  const ordenanza = buscar(celular?.detalle ?? elegida);
  if (celular && !celular.detalle) {
    seccion.append(listaDeOrdenanzas(estado, undefined, acciones));
    return seccion;
  }
  const detalle = crear("div", "", "votacion");
  if (celular?.sub === "concejales") {
    detalle.append(crear("h3", nombreDeOrdenanza(ordenanza)), ...cuentaDeVotos(estado, ordenanza));
    detalle.append(...concejales(estado, ordenanza, acciones));
  } else {
    detalle.append(...detalleDeOrdenanza(estado, ordenanza, acciones));
    if (celular) {
      detalle.append(boton("Ver concejales y negociar", () => acciones.verConcejales(), "", "concejales"));
    } else {
      const votarla = botonDeVotar(estado, claveDe(ordenanza), acciones);
      if (votarla) detalle.append(votarla);
      detalle.append(...concejales(estado, ordenanza, acciones));
    }
  }
  if (celular) {
    seccion.append(detalle);
    return seccion;
  }
  const columnas = crear("div", "", "columnas");
  columnas.append(listaDeOrdenanzas(estado, claveDe(ordenanza), acciones), detalle);
  seccion.append(columnas);
  return seccion;
}
