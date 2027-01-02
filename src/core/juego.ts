/** Punto de entrada del motor. Ninguna función modifica el estado que recibe. */
import { alcanza, cuotas, dentroDelTopeDeDeuda, gastosFijos, ingresos, prestamoDe } from "./caja";
import { claveDe, obrasPorVoto, revisarAliados, revisarCompromisos, votar } from "./concejo";
import { config } from "./config";
import { avanzarCuadras, loResuelveElAsfalto } from "./cuadras";
import { reelegir } from "./reeleccion";
import { cargos, direccionDe, enPie, indemnizaciones, municipioDe, perdidaPorServicios, remover } from "./municipio";
import {
  aplicarProyecto,
  areas,
  castigoPorSubas,
  efectosDeAreas,
  nivelDe,
  proyectoVigente,
} from "./areas";
import { prometerBaja, revisarEstaciones, sostenerTasa } from "./estaciones";
import { cerrarElectorado } from "./electorado";
import { eventosDelMes } from "./eventos";
import { avanzarObras, buscarObra, cuotaDe, ponerEnMarcha } from "./obras";
import { cambiarDeAnio, tocaPresupuesto } from "./presupuesto";
import { puntaje } from "./puntaje";
import {
  armarAgenda,
  avanzarReclamos,
  ayudaDe,
  costoDe,
  esperaServicio,
  empeorar,
  generarReclamos,
  loResuelveLaObra,
  opcionesDelReclamo,
  plantillaDe,
  puedeDerivar,
  puedePatear,
  sortearCon,
} from "./reclamos";
import {
  type Estado,
  type Fin,
  type Gobierno,
  type Ordenanza,
  type Resultado,
  type Suceso,
  type Voto,
} from "./tipos";

const acotar = (aprobacion: number) => Math.max(0, Math.min(100, aprobacion));
const no = (motivo: string) => ({ ok: false, motivo }) as const;
const si = (estado: Estado) => ({ ok: true, estado }) as const;
const TERMINADA = "La partida ya terminó.";

export function nuevaPartida(barrios: string[], semilla: number, gobierno: Gobierno): Estado {
  if (barrios.length === 0) throw new Error("Hacen falta barrios para jugar");
  return generarReclamos({
    ...armarAgenda(semilla >>> 0),
    concejo: gobierno.concejo,
    preside: gobierno.preside,
    aliados: [...gobierno.aliados],
    pasados: [],
    barrios,
    mes: 1,
    caja: config.cajaInicial,
    aprobacion: config.aprobacionInicial,
    mesesEnRojo: 0,
    subasDeTasas: 0,
    prorrogado: false,
    cuotasDePrestamo: 0,
    cuotaDePrestamo: 0,
    reclamos: [],
    mantenimiento: false,
    mesesDeMantenimiento: 0,
    fondosProvinciales: false,
    convenioVias: false,
    proximoReclamo: 1,
    reclamosResueltos: 0,
    pendientes: [],
    vueltas: 0,
    obras: [],
    lealtades: { ...gobierno.lealtades },
    compromisos: [],
    votadasEsteMes: [],
    novedades: [],
  });
}

export function resolverReclamo(
  estado: Estado,
  reclamoId: number,
  opcionId: string,
  /** Control de obra: cuesta más y el drenaje no falla. */
  control = false,
): Resultado {
  if (estado.fin) return no(TERMINADA);
  const reclamo = estado.reclamos.find((r) => r.id === reclamoId);
  if (!reclamo) return no("Ese reclamo no existe.");
  if (reclamo.arreglo) return no("Ese reclamo ya se está atendiendo.");
  const opcion = opcionesDelReclamo(reclamo).find((o) => o.id === opcionId);
  if (!opcion) return no("Esa opción no existe.");
  if (opcion.id === "bajar" || opcion.id === "aceptar") return si(prometerBaja(estado, reclamo, opcion.id));
  if (reclamo.plantillaId === "estaciones" && opcion.id === "sostener") return si(sostenerTasa(estado, reclamo));
  const conControl = control && opcion.id === "drenaje";
  const costo = costoDe(opcion, reclamo, estado.mes, conControl);
  if (!alcanza(estado.caja, costo)) return no("No alcanza la caja.");

  const caja = estado.caja - costo;
  // Sin plazo: se atiende en el acto. Si es un parche, queda agendada la vuelta.
  if (opcion.meses === 0) {
    const { plantillaId, barrio, gravedad, pateado, derivado, malaObra } = reclamo;
    const mejora = { plantillaId, barrio, opcion: opcion.id, mes: estado.mes };
    const vuelta = opcion.vuelveEn && {
      ...(pateado && { pateado }),
      ...(derivado && { derivado }),
      ...(malaObra && { malaObra }),
      ...(opcion.id === "mesa" && reclamo.plantillaId === "estaciones" && { pedido: true }),
      plantillaId,
      barrio,
      gravedad: empeorar(gravedad),
      vuelveMes: estado.mes + opcion.vuelveEn,
    };
    return si({
      ...estado,
      caja,
      aprobacion: acotar(estado.aprobacion + opcion.aprobacion),
      reclamos: estado.reclamos.filter((r) => r.id !== reclamoId),
      reclamosResueltos: estado.reclamosResueltos + (vuelta ? 0 : 1),
      pendientes: vuelta ? [...estado.pendientes, vuelta] : estado.pendientes,
      ...(!vuelta && { mejoras: [...(estado.mejoras ?? []), mejora] }),
    });
  }
  const arreglo = {
    mesesRestantes: opcion.meses,
    aprobacion: opcion.aprobacion,
    opcion: conControl ? "drenaje-control" : opcion.id,
    ...(opcion.gestion && { gestion: true }),
  };
  return si({
    ...estado,
    caja,
    reclamos: estado.reclamos.map((r) => (r.id === reclamoId ? { ...r, arreglo } : r)),
  });
}

/** Ayuda inmediata y reclamo a la Provincia a la vez: se pagan los dos. */
export function ayudarYReclamar(estado: Estado, reclamoId: number, via: "gestionar" | "derivar"): Resultado {
  if (estado.fin) return no(TERMINADA);
  const r = estado.reclamos.find((x) => x.id === reclamoId);
  if (!r || r.arreglo || !esperaServicio(r)) return no("Ese reclamo no admite las dos cosas.");
  const ayuda = ayudaDe(r);
  const costo = costoDe(ayuda, r, estado.mes);
  const gestion = plantillaDe(r).opciones.find((o) => o.gestion);
  if (via === "gestionar" && !gestion) return no("Ese reclamo no admite las dos cosas.");
  if (!alcanza(estado.caja, costo + (via === "gestionar" ? costoDe(gestion!, r, estado.mes) : 0))) {
    return no("No alcanza la caja.");
  }
  const reclamado = via === "gestionar" ? resolverReclamo(estado, reclamoId, gestion!.id) : derivarReclamo(estado, reclamoId);
  if (!reclamado.ok) return reclamado;
  const e = reclamado.estado;
  return si({
    ...e,
    caja: e.caja - costo,
    aprobacion: acotar(e.aprobacion + ayuda.aprobacion),
    reclamos: e.reclamos.map((x) => (x.id === reclamoId ? { ...x, ayuda: config.mesesDeAyudaReclamando } : x)),
  });
}

/** Se terminó la ayuda y la Provincia no contestó: se paga otra vez. */
export function ayudarDeNuevo(estado: Estado, reclamoId: number): Resultado {
  if (estado.fin) return no(TERMINADA);
  const r = estado.reclamos.find((x) => x.id === reclamoId);
  if (!r?.arreglo?.gestion || !esperaServicio(r) || r.ayuda) return no("Ahí no hace falta ayudar.");
  const ayuda = ayudaDe(r);
  const costo = costoDe(ayuda, r, estado.mes);
  if (!alcanza(estado.caja, costo)) return no("No alcanza la caja.");
  return si({
    ...estado,
    caja: estado.caja - costo,
    reclamos: estado.reclamos.map((x) => (x === r ? { ...x, ayuda: config.mesesDeAyudaReclamando } : x)),
  });
}

function salida(estado: Estado, reclamoId: number) {
  return estado.fin ? undefined : estado.reclamos.find((r) => r.id === reclamoId);
}

/** Se cierra sin gastar. Cuesta más cuanto más grave está, y no cuenta como resuelto. */
export function rechazarReclamo(estado: Estado, reclamoId: number): Resultado {
  if (estado.fin) return no(TERMINADA);
  const r = salida(estado, reclamoId);
  if (!r) return no("Ese reclamo no existe.");
  if (r.arreglo) return no("Ese reclamo ya se está atendiendo.");
  if (plantillaDe(r).sinSalidas) return no("Ese reclamo no se puede rechazar.");
  const texto = `Rechazaste: ${plantillaDe(r).titulo} (${r.barrio}).`;
  return si({
    ...estado,
    aprobacion: acotar(estado.aprobacion - config.salidas.rechazar[r.gravedad]),
    reclamos: estado.reclamos.filter((x) => x !== r),
    novedades: [...estado.novedades, { tipo: "rechazo", texto, detalle: r.barrio }],
  });
}

/** Desaparece unos meses y vuelve un escalón peor. */
export function patearReclamo(estado: Estado, reclamoId: number): Resultado {
  if (estado.fin) return no(TERMINADA);
  const r = salida(estado, reclamoId);
  if (!r || !puedePatear(r)) return no("Ese reclamo no se puede patear.");
  const { plantillaId, barrio, gravedad, derivado, malaObra } = r;
  const vuelta = {
    ...(derivado && { derivado }),
    ...(malaObra && { malaObra }),
    plantillaId,
    barrio,
    gravedad: empeorar(gravedad),
    vuelveMes: estado.mes + config.salidas.patear.meses,
    pateado: true,
  };
  return si({
    ...estado,
    reclamos: estado.reclamos.filter((x) => x !== r),
    pendientes: [...estado.pendientes, vuelta],
  });
}

/** Se pasa a la Provincia: no cuesta plata y puede no resolverse. */
export function derivarReclamo(estado: Estado, reclamoId: number): Resultado {
  if (estado.fin) return no(TERMINADA);
  const r = salida(estado, reclamoId);
  if (!r || !puedeDerivar(r)) return no("Ese reclamo no se puede derivar.");
  const arreglo = { mesesRestantes: config.salidas.derivar.meses, aprobacion: 0, gestion: true };
  return si({
    ...estado,
    aprobacion: acotar(estado.aprobacion - config.salidas.derivar.aprobacion),
    reclamos: estado.reclamos.map((x) => (x === r ? { ...r, arreglo, derivado: true } : x)),
  });
}

/** Actualizar o no el módulo tributario lo decide el intendente (Ord. 6985/2023, art. 63 bis). */
export function cambiarMtm(estado: Estado): Resultado {
  if (estado.fin) return no(TERMINADA);
  return si({ ...estado, mtmDesde: estado.mtmDesde === undefined ? estado.mes : undefined });
}

export function cambiarMantenimiento(estado: Estado): Resultado {
  if (estado.fin) return no(TERMINADA);
  return si({ ...estado, mantenimiento: !estado.mantenimiento });
}

/** Motivo por el que una obra no se puede empezar, si lo hay. */
function impedimento(estado: Estado, obraId: string, barrio?: string): string | undefined {
  const obra = buscarObra(obraId);
  if (!obra) return "Esa obra no existe.";
  if (obra.retirada) return "Esa obra ya no se ofrece.";
  const hechas = estado.obras.filter((o) => o.obraId === obraId);
  // Las grandes y las de ciudad se hacen una vez; las barriales, de a una y una sola vez por barrio.
  if ((obra.grande || obra.ciudad) && hechas.length > 0) return "Esa obra ya se hizo o está en marcha.";
  if (hechas.some((o) => !o.terminada)) return "Ya hay una obra así en marcha.";
  if (hechas.some((o) => o.barrio === barrio)) return "Ese barrio ya tiene esa obra.";
  if (obra.requiereVias && estado.convenioVias === false) {
    return "Primero hay que conseguir el convenio por el suelo de las vías.";
  }
  if (!alcanza(estado.caja, cuotaDe(obraId, estado.mes, estado.fondosProvinciales))) return "No alcanza la caja.";
}

export function iniciarObra(estado: Estado, obraId: string, barrio?: string): Resultado {
  if (estado.fin) return no(TERMINADA);
  const motivo = impedimento(estado, obraId, barrio);
  if (motivo) return no(motivo);
  if (buscarObra(obraId)!.grande) return no("Una obra grande la tiene que aprobar el Concejo.");
  if (buscarObra(obraId)!.ciudad) return si(ponerEnMarcha(estado, obraId));
  if (!barrio || !estado.barrios.includes(barrio)) return no("Elegí un barrio para la obra.");
  return si(ponerEnMarcha(estado, obraId, barrio));
}

export function nombreDeOrdenanza(ordenanza: Ordenanza): string {
  if (ordenanza.tipo === "presupuesto") {
    return ordenanza.suba ? "Presupuesto con suba de tasas" : "Presupuesto";
  }
  if (ordenanza.tipo === "prestamo") return "Préstamo";
  if (ordenanza.tipo === "concesion") return "Concesión en los parques";
  if (ordenanza.tipo === "tramites") return "Simplificar trámites";
  if (ordenanza.tipo === "secretarias") return "Unificar dos secretarías";
  if (ordenanza.tipo === "concesionServicio") {
    return `Concesionar ${direccionDe(ordenanza.servicio)!.nombre.split(" (")[0].toLowerCase()}`;
  }
  return buscarObra(ordenanza.obraId)!.nombre;
}

/** Motivo por el que una ordenanza no se puede tratar, si lo hay. */
export function impedimentoDeOrdenanza(estado: Estado, ordenanza: Ordenanza): string | undefined {
  // Las dos versiones del presupuesto son el mismo proyecto: una votación por mes.
  const yaVotada = estado.votadasEsteMes.some((c) => c.split(":")[0] === ordenanza.tipo);
  if (ordenanza.tipo === "presupuesto") {
    if (estado.presupuestoAprobado) return "El presupuesto del año que viene ya está aprobado.";
    if (!tocaPresupuesto(estado)) {
      return "El presupuesto se presenta de octubre a diciembre, en los primeros tres años.";
    }
    if (yaVotada) return "Ya se votó este mes.";
    if (ordenanza.suba && estado.subasDeTasas >= config.tasas.maximoDeSubas) {
      return "No se pueden subir más las tasas.";
    }
  }
  if (ordenanza.tipo === "concesion" && estado.concesion) return "La concesión ya está aprobada.";
  if (ordenanza.tipo === "secretarias" && municipioDe(estado).secretarias !== undefined) {
    return "Ya son cuatro secretarías.";
  }
  if (ordenanza.tipo === "concesionServicio" && !enPie(estado, ordenanza.servicio)) {
    return "Ese servicio ya está concesionado.";
  }
  if (ordenanza.tipo === "tramites") {
    if (estado.tramites !== undefined) return "La simplificación ya está aprobada.";
    if (!alcanza(estado.caja, config.tramites.costo)) return "No alcanza la caja.";
  }
  if (estado.votadasEsteMes.includes(claveDe(ordenanza))) return "Ya se votó este mes.";
  if (ordenanza.tipo === "prestamo" && estado.cuotasDePrestamo > 0) {
    return "Ya estás pagando un préstamo.";
  }
  if (ordenanza.tipo === "prestamo") {
    const { cuota } = prestamoDe(estado.mes);
    if (!dentroDelTopeDeDeuda(cuota, config.prestamo.cuotas, ingresos(estado))) {
      return "La cuota supera el tope de deuda que fija la ley.";
    }
  }
  if (ordenanza.tipo === "obra") {
    const motivo = impedimento(estado, ordenanza.obraId);
    if (motivo) return motivo;
    if (!buscarObra(ordenanza.obraId)!.grande) return "Esa obra no necesita al Concejo.";
  }
}

/** "7 a 5"; en un empate aprobado aclara cómo se definió. */
export function recuento(aprobada: boolean, votos: Voto[]): string {
  const si = votos.filter((v) => v.aFavor).length;
  const desempate = aprobada && si * 2 === votos.length ? ", con el desempate de quien preside" : "";
  return `${si} a ${votos.length - si}${desempate}`;
}

function votacionComoSuceso(ordenanza: Ordenanza, aprobada: boolean, votos: Voto[]): Suceso {
  const nombre = nombreDeOrdenanza(ordenanza);
  const resultado = aprobada ? "aprobó" : "rechazó";
  return {
    tipo: aprobada ? "aprobada" : "rechazada",
    texto: `El Concejo ${resultado}: ${nombre} (${recuento(aprobada, votos)}).`,
    detalle: nombre,
  };
}

export function proponerOrdenanza(
  estado: Estado,
  ordenanza: Ordenanza,
  compeler = false,
): { ok: true; estado: Estado; aprobada: boolean; votos: Voto[] } | { ok: false; motivo: string } {
  if (estado.fin) return no(TERMINADA);
  const motivo = impedimentoDeOrdenanza(estado, ordenanza);
  if (motivo) return no(motivo);

  const clave = claveDe(ordenanza);
  const { aprobada, votos, sinQuorum } = votar(estado, ordenanza);
  if (sinQuorum && !compeler) return no("Sin quórum: la oposición no baja al recinto.");
  let nuevo: Estado = {
    ...estado,
    votadasEsteMes: [...estado.votadasEsteMes, clave],
    novedades: [...estado.novedades, votacionComoSuceso(ordenanza, aprobada, votos)],
    compromisos: estado.compromisos
      .map((c) => (c.ordenanza === clave ? { ...c, votado: true } : c))
      .filter((c) => !(c.votado && c.cumplido)),
  };
  if (aprobada && ordenanza.tipo === "presupuesto") {
    // La suba rige desde enero, pero el malestar es inmediato.
    nuevo.presupuestoAprobado = {
      suba: ordenanza.suba,
      ...(estado.proyecto && { proyecto: proyectoVigente(estado) }),
    };
    if (ordenanza.suba) nuevo.aprobacion = acotar(nuevo.aprobacion + config.tasas.aprobacion);
    nuevo.aprobacion = acotar(nuevo.aprobacion - castigoPorSubas(estado, proyectoVigente(estado)));
  } else if (aprobada && ordenanza.tipo === "secretarias") {
    nuevo.municipio = { ...municipioDe(estado), secretarias: estado.mes };
    const secretario = cargos.find((c) => c.rango === "secretario" && c.unidad === "cultura")!;
    const r = remover(nuevo, [secretario.id]);
    if (r.ok) nuevo = r.estado;
  } else if (aprobada && ordenanza.tipo === "concesionServicio") {
    const m = municipioDe(estado);
    nuevo.municipio = {
      ...m,
      concesiones: { ...m.concesiones, [ordenanza.servicio]: estado.mes },
      conflicto: Math.min(100, m.conflicto + config.municipio.conflicto.concesion),
    };
  } else if (aprobada && ordenanza.tipo === "tramites") {
    nuevo.tramites = estado.mes;
    nuevo.caja -= config.tramites.costo;
    nuevo.aprobacion = acotar(nuevo.aprobacion + config.tramites.aprobacion);
    nuevo.novedades = [
      ...nuevo.novedades,
      {
        tipo: "economia",
        texto: "Se unifican pedidos y hay plazos y trámite digital: abrir un local o construir lleva menos.",
        detalle: "trámites",
      },
    ];
  } else if (aprobada && ordenanza.tipo === "prestamo") {
    const prestamo = prestamoDe(estado.mes);
    nuevo.caja += prestamo.monto;
    nuevo.cuotaDePrestamo = prestamo.cuota;
    nuevo.cuotasDePrestamo = config.prestamo.cuotas;
  } else if (aprobada && ordenanza.tipo === "concesion") {
    // La licitación previa demora el canon (Ley 1597, art. 90).
    nuevo.concesion = { desdeMes: estado.mes + config.concesion.mesesDeLicitacion };
    nuevo.aprobacion = acotar(nuevo.aprobacion + config.concesion.aprobacion);
  } else if (aprobada && ordenanza.tipo === "obra") {
    nuevo = ponerEnMarcha(nuevo, ordenanza.obraId);
  }
  return { ok: true, estado: nuevo, aprobada, votos };
}

/**
 * Se le prometen obras barriales a un concejal. Con ordenanza, a cambio de su voto; sin ella,
 * para que un aliado no se vaya.
 */
export function negociar(
  estado: Estado,
  concejalId: string,
  obraIds: string[],
  ordenanza?: Ordenanza,
): Resultado {
  if (estado.fin) return no(TERMINADA);
  const concejal = estado.concejo.find((c) => c.id === concejalId);
  if (!concejal) return no("Ese concejal no existe.");
  if (!ordenanza && !estado.aliados.includes(concejalId)) {
    return no("Sin una ordenanza de por medio, solo se acuerda con un aliado.");
  }
  const pide = obrasPorVoto(concejal, estado);
  if (new Set(obraIds).size !== pide) {
    return no(pide === 1 ? "Elegí una obra." : `Pide ${pide} obras distintas.`);
  }
  for (const obraId of obraIds) {
    const obra = buscarObra(obraId);
    if (!obra || obra.grande || obra.ciudad) return no("Solo se puede prometer una obra barrial.");
    if (estado.obras.some((o) => o.obraId === obraId && !o.terminada)) {
      return no("Esa obra ya está en marcha.");
    }
    if (estado.compromisos.some((c) => c.obraId === obraId)) return no("Esa obra ya está prometida.");
  }
  if (estado.compromisos.some((c) => c.concejalId === concejalId)) {
    return no("Ya tenés un compromiso pendiente con esa persona.");
  }
  const motivo = ordenanza && impedimentoDeOrdenanza(estado, ordenanza);
  if (motivo) return no(motivo);
  const venceMes = estado.mes + config.concejo.plazoDeCompromiso;
  const nuevos = obraIds.map((obraId) => ({
    concejalId,
    obraId,
    ordenanza: ordenanza ? claveDe(ordenanza) : "alianza",
    venceMes,
    votado: !ordenanza,
    cumplido: false,
  }));
  return si({ ...estado, compromisos: [...estado.compromisos, ...nuevos] });
}

/** El conflicto gremial baja solo, pero mientras está alto puede terminar en paro. */
function conflictoDelMes(estado: Estado) {
  const m = estado.municipio;
  const sucesos: Suceso[] = [];
  if (!m) return { azar: estado.azar, municipio: undefined, enParo: false, sucesos };
  const c = config.municipio.conflicto;
  let { paro } = m;
  let azar = estado.azar;
  if (paro === 0 && m.conflicto > c.paroDesde) {
    const sorteo = sortearCon(azar);
    if (sorteo.sortear(100) < m.conflicto - c.paroDesde) {
      paro = c.mesesDeParo;
      sucesos.push({ tipo: "paro", texto: "Los gremios municipales pararon: los arreglos se frenan.", detalle: "" });
    }
    azar = sorteo.semilla();
  }
  const enParo = paro > 0;
  const municipio = { ...m, paro: Math.max(0, paro - 1), conflicto: Math.max(0, m.conflicto - c.bajaPorMes) };
  return { azar, municipio, enParo, sucesos };
}

/** Con la aprobación alta la gente pide más, y un recorte hondo se siente todos los meses. */
export function exigencia(estado: Estado): number {
  const x = config.exigencia;
  const vara = Math.floor(Math.max(0, estado.aprobacion - x.desde) / x.puntosPorEscalon);
  const hondo = areas.reduce((n, a) => n + Math.max(0, -nivelDe(estado, a.id) - x.recorteTolerado), 0);
  return vara + Math.floor(hondo * x.aprobacionPorRecorteHondo + 1e-9);
}

/** Para que se vea en el diario por qué baja la aprobación. */
function pedidosDeMas(estado: Estado): Suceso[] {
  const puntos = exigencia(estado);
  if (puntos === 0) return [];
  const texto = `La gente pide más (aprobación alta o recortes hondos): ${puntos} puntos menos.`;
  return [{ tipo: "economia", texto, detalle: "" }];
}

export function cerrarMes(estado: Estado): Resultado {
  if (estado.fin) return no(TERMINADA);

  const entra = ingresos(estado);
  const gastos = gastosFijos(estado);
  const enCuotas = cuotas(estado);
  const caja = estado.caja + entra - gastos - enCuotas - Math.round(indemnizaciones(estado));
  const gremio = conflictoDelMes(estado);

  const obras = avanzarObras(estado.obras);
  const asfalto = avanzarCuadras(estado);
  const conAsfalto = { ...estado, cuadras: asfalto.cuadras };
  const reclamos = avanzarReclamos(estado.reclamos, gremio.azar, estado.mes);
  // Con paro, los arreglos en curso no avanzan.
  if (gremio.enParo) {
    reclamos.reclamos = reclamos.reclamos.map((r) => {
      const antes = estado.reclamos.find((x) => x.id === r.id);
      return antes?.arreglo ? antes : r;
    });
  }
  const concejo = revisarCompromisos(estado, estado.mes >= config.mesesDeMandato);

  // Las obras hechas se llevan sus reclamos, incluidos los parches.
  const solucionado = (r: { plantillaId: string; barrio: string }) =>
    loResuelveLaObra(r.plantillaId, obras.obras) || loResuelveElAsfalto(r.plantillaId, r.barrio, conAsfalto);
  // Una gestión que desaparece al cerrar el mes es una gestión que salió bien.
  const gestionLograda = (plantillaId: string) =>
    estado.reclamos.some(
      (r) =>
        r.plantillaId === plantillaId &&
        r.arreglo?.gestion &&
        !reclamos.reclamos.some((q) => q.id === r.id),
    );
  // Con paro no termina ningún arreglo.
  const mejoras = gremio.enParo ? [] : reclamos.mejoras;
  const quedan = reclamos.reclamos.filter((r) => !solucionado(r));
  const pendientes = estado.pendientes.filter((r) => !solucionado(r));
  const porObra =
    reclamos.reclamos.length - quedan.length + estado.pendientes.length - pendientes.length;

  let aprobacion = acotar(
    estado.aprobacion +
      obras.aprobacion +
      asfalto.aprobacion +
      reclamos.aprobacion +
      concejo.aprobacion -
      (gremio.enParo ? config.municipio.conflicto.aprobacionPorMesDeParo : 0) -
      perdidaPorServicios(estado) -
      config.desgasteMensual -
      exigencia(estado),
  );
  const mesesEnRojo = caja < 0 ? estado.mesesEnRojo + 1 : 0;

  const { sucesos: delAnio, ...anio } = cambiarDeAnio(estado);
  const alianza = revisarAliados(estado, concejo.lealtades);

  const nuevo: Estado = {
    ...estado,
    ...anio,
    caja,
    aprobacion,
    mesesEnRojo,
    obras: obras.obras,
    ...(asfalto.cuadras && { cuadras: asfalto.cuadras }),
    mesesDeMantenimiento: estado.mantenimiento ? estado.mesesDeMantenimiento + 1 : 0,
    fondosProvinciales: estado.fondosProvinciales || gestionLograda("fondos"),
    convenioVias: estado.convenioVias === false ? gestionLograda("suelo") : estado.convenioVias,
    azar: reclamos.azar,
    ...(gremio.municipio && { municipio: gremio.municipio }),
    reclamos: quedan,
    agenda: estado.agenda.filter((r) => !solucionado(r)),
    pendientes,
    ...(mejoras.length > 0 && { mejoras: [...(estado.mejoras ?? []), ...mejoras] }),
    reclamosResueltos: estado.reclamosResueltos + reclamos.resueltos + porObra,
    cuotasDePrestamo: Math.max(0, estado.cuotasDePrestamo - 1),
    lealtades: alianza.lealtades,
    aliados: alianza.aliados,
    pasados: alianza.pasados,
    compromisos: concejo.compromisos,
    votadasEsteMes: [],
    novedades: [],
    resumen: {
      mes: estado.mes,
      ingresos: entra,
      gastos,
      cuotas: enCuotas,
      cambioDeAprobacion: aprobacion - estado.aprobacion,
      caja,
      aprobacion,
      sucesos: [...estado.novedades, ...pedidosDeMas(estado), ...gremio.sucesos, ...obras.sucesos, ...asfalto.sucesos, ...reclamos.sucesos, ...concejo.sucesos, ...alianza.sucesos, ...delAnio],
    },
  };

  // Si el presupuesto aprobado entra a regir, se aplican sus áreas y rebajas.
  const proyecto = !anio.presupuestoAprobado && estado.presupuestoAprobado?.proyecto;
  if (proyecto) {
    const aplicado = aplicarProyecto(estado, proyecto, estado.mes + 1);
    nuevo.areas = aplicado.areas;
    nuevo.rebajas = aplicado.rebajas;
    nuevo.cambiosDeTasas = aplicado.cambiosDeTasas;
    nuevo.resumen!.sucesos.push(...aplicado.sucesos);
    nuevo.proyecto = undefined;
    nuevo.aprobacion = acotar(nuevo.aprobacion + aplicado.aprobacion);
  }

  // Se mira con el mes que empieza, que es cuando rige el presupuesto nuevo.
  Object.assign(nuevo, revisarEstaciones({ ...nuevo, mes: estado.mes + 1 }), { mes: nuevo.mes });
  aprobacion = nuevo.aprobacion;
  nuevo.resumen!.aprobacion = aprobacion;
  nuevo.resumen!.cambioDeAprobacion = aprobacion - estado.aprobacion;

  nuevo.electorado = cerrarElectorado(nuevo);

  let fin: Fin | undefined;
  if (mesesEnRojo >= config.mesesConCajaNegativaParaPerder) fin = { motivo: "caja" };
  else if (aprobacion < config.aprobacionMinima) fin = { motivo: "aprobacion" };
  else if (estado.mes >= config.mesesDeMandato) {
    fin = { motivo: "mandato", puntaje: puntaje(nuevo), reeleccion: reelegir(nuevo) };
  }
  if (fin) return si({ ...nuevo, fin });
  return si(generarReclamos(eventosDelMes(efectosDeAreas({ ...nuevo, mes: estado.mes + 1 }))));
}
