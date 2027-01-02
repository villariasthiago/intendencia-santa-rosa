/**
 * Organigrama y planta. Áreas, direcciones, gasto y cargos salen de ORGANIGRAMA.md; sueldos, reparto de
 * cargos, ahorros y conflicto son ficticios. Los montos, en millones de 2027 por mes. Sin DOM.
 */
import areasJson from "../data/areas.json";
import organigramaJson from "../data/organigrama.json";
import { config } from "./config";
import type { Estado, Municipio, Resultado } from "./tipos";

export interface Direccion {
  id: string;
  nombre: string;
  /** Presupuesto anual, en millones. */
  gasto: number;
}
export interface Unidad {
  id: string;
  nombre: string;
  personal: number;
  gasto: number;
  direcciones: Direccion[];
}
export type Rango = keyof typeof config.municipio.sueldos;
export interface Cargo {
  id: string;
  nombre: string;
  rango: Rango;
  unidad: string;
  direccion?: string;
  removible: boolean;
  /** Es empleado de planta: si sale del cargo vuelve a su puesto (Ley 643, art. 45). */
  deCarrera: boolean;
  /** Partido aliado del que viene. Regla del juego. */
  partido?: "ucr" | "pro" | "co";
}

export const unidades: Unidad[] = organigramaJson;
export const unidadDe = (id: string) => unidades.find((u) => u.id === id)!;
export const direccionDe = (id: string) => unidades.flatMap((u) => u.direcciones).find((d) => d.id === id);
export const unidadDeDireccion = (id: string) => unidades.find((u) => u.direcciones.some((d) => d.id === id))!;

const SECRETARIAS = ["gobierno", "desarrollo", "cultura", "hacienda", "obras"];
const SIN_JEFE_REMOVIBLE = ["hacienda-contaduria-general", "hacienda-tesoreria-general"];
const DIRECCIONES_GENERALES = [
  "intendencia-direccion-general-de-administracion",
  "hacienda-direccion-general-de-compras",
  "hacienda-rentas",
];
const esSecretaria = (d: Direccion) => d.nombre === "Secretaría";

/** Los 65 cargos del Ejecutivo, menos el del intendente, que es el jugador. */
function armarCargos(): Cargo[] {
  const cargos: Omit<Cargo, "deCarrera" | "partido">[] = [];
  const sumar = (rango: Rango, nombre: string, unidad: string, direccion?: string, removible = true) =>
    cargos.push({ id: `cargo-${cargos.length + 1}`, rango, nombre, unidad, direccion, removible });
  for (const u of SECRETARIAS) sumar("secretario", unidadDe(u).nombre.replace("Secretaría", "Secretario"), u);
  const conJefe = unidades
    .filter((u) => u.id !== "emsu")
    .flatMap((u) => u.direcciones.map((d) => ({ u, d })))
    .filter(({ d }) => !esSecretaria(d) && !SIN_JEFE_REMOVIBLE.includes(d.id));
  for (const { u, d } of conJefe) {
    const rango: Rango = DIRECCIONES_GENERALES.includes(d.id) ? "director general" : "director";
    const conTitulo = rango !== "director" || d.nombre.startsWith("Dirección");
    sumar(rango, conTitulo ? d.nombre : `Dirección de ${d.nombre}`, u.id, d.id);
  }
  // Las 17 subdirecciones, en las direcciones que más gastan.
  [...conJefe]
    .sort((a, b) => b.d.gasto - a.d.gasto)
    .slice(0, 17)
    .forEach(({ u, d }) => sumar("subdirector", `Subdirección: ${d.nombre}`, u.id, d.id));
  for (let i = 1; i <= 3; i++) sumar("asesor", `Asesoría ${i}`, "intendencia");
  const emsu = unidadDe("emsu").direcciones.filter((d) => d.nombre !== "Directorio");
  emsu.forEach((d, i) =>
    sumar("gerente", `${i === 3 ? "Subgerencia" : "Gerencia"} de ${d.nombre}`, "emsu", d.id),
  );
  sumar("presidente", "Presidencia del Mercado Concentrador", "intendencia");
  for (const n of ["Contador", "Subcontador", "Tesorero", "Subtesorero"]) {
    sumar("director", n, "hacienda", undefined, false);
  }
  sumar("director", "Juez de Faltas", "juzgado", undefined, false);
  sumar("director", "Secretario del Juzgado de Faltas", "juzgado", undefined, false);

  return cargos.map((c, i) => ({
    ...c,
    deCarrera: c.removible && i % 4 === 2,
    partido: !c.removible ? undefined : i % 7 === 3 ? "ucr" : i % 7 === 5 ? "pro" : i % 11 === 7 ? "co" : undefined,
  }));
}

export const cargos: Cargo[] = armarCargos();
export const removibles = cargos.filter((c) => c.removible);

export const municipioDe = (e: Estado): Municipio =>
  e.municipio ?? { removidos: [], premiados: [], fusiones: {}, cierres: {}, concesiones: {}, conflicto: 0, paro: 0 };

export const estaRemovido = (e: Estado, id: string) => municipioDe(e).removidos.includes(id);
export const sueldoDe = (c: Cargo) => config.municipio.sueldos[c.rango];
/** Lo que se ahorra al sacarlo: el de carrera sigue cobrando su sueldo de planta. */
export const ahorroDe = (c: Cargo) => sueldoDe(c) * (c.deCarrera ? config.municipio.parteDeCarrera : 1);
/** El partido aliado al que responde el cargo, si ese partido está en tu alianza. */
export const aliadoDe = (e: Estado, c: Cargo) =>
  c.partido && e.concejo.some((x) => x.partido === c.partido && e.aliados.includes(x.id))
    ? c.partido
    : undefined;

/** Qué parte de su área representa una dirección. */
const peso = (d: Direccion) => d.gasto / unidadDeDireccion(d.id).gasto;
export const personalDe = (d: Direccion) => (unidadDeDireccion(d.id).personal * peso(d)) / 12;
export function bienesDe(d: Direccion): number {
  const area = areasJson.find((a) => a.id === unidadDeDireccion(d.id).id);
  return area ? area.monto * peso(d) : 0;
}
export const personalTotal = () => config.gastos.personal;

export const sePuedeCerrar = (d: Direccion) =>
  unidadDeDireccion(d.id).id !== "emsu" && !esSecretaria(d) && !SIN_JEFE_REMOVIBLE.includes(d.id);
export const enPie = (e: Estado, id: string) => {
  const m = municipioDe(e);
  return m.cierres[id] === undefined && m.fusiones[id] === undefined && m.concesiones[id] === undefined;
};

/** Qué parte del gasto de un área se sigue haciendo desde el municipio: lo cerrado y lo concesionado no. */
export function parteEnPie(e: Estado, areaId: string): number {
  const m = e.municipio;
  if (!m) return 1;
  const fuera = [
    ...Object.keys(m.cierres),
    ...Object.entries(m.concesiones)
      .filter(([, mes]) => e.mes - mes >= config.municipio.concesion.mesesDeLicitacion)
      .map(([id]) => id),
  ];
  return fuera
    .filter((id) => unidadDeDireccion(id).id === areaId)
    .reduce((resto, id) => resto - peso(direccionDe(id)!), 1);
}

/** Cuánto menos sale por mes: en personal y en el resto. Negativo si cuesta más. */
export function ahorros(e: Estado): { personal: number; resto: number } {
  const m = e.municipio;
  if (!m) return { personal: 0, resto: 0 };
  const c = config.municipio;
  const total = personalTotal();
  let personal = removibles.filter((x) => m.removidos.includes(x.id)).reduce((n, x) => n + ahorroDe(x), 0);
  let resto = 0;
  if (m.temporarios !== undefined) personal += total * c.temporariosDeTodaLaPlanta;
  if (m.congelado !== undefined) {
    personal += total * Math.min(c.congelarMaximo, c.congelarPorMes * (e.mes - m.congelado));
  }
  if (m.retiros !== undefined && e.mes > m.retiros) personal += total * c.retiros;
  for (const [id, mes] of Object.entries(m.cierres)) {
    const d = direccionDe(id)!;
    resto += bienesDe(d);
    // Los temporarios cesan en el acto; los confirmados cobran hasta 24 meses (arts. 46 a 48).
    const libres = e.mes - mes >= c.mesesDeDisponibilidad ? 1 : c.temporarios;
    personal += personalDe(d) * libres;
  }
  for (const [id, mes] of Object.entries(m.concesiones)) {
    if (e.mes - mes < c.concesion.mesesDeLicitacion) continue;
    const d = direccionDe(id)!;
    const costo = personalDe(d) + bienesDe(d);
    const desde = e.mes - mes - c.concesion.mesesDeLicitacion;
    const salen = desde >= c.mesesDeDisponibilidad ? 1 : c.concesion.personalQuePasa;
    personal += personalDe(d) * salen;
    resto += bienesDe(d) - costo * (c.concesion.costo + c.concesion.control);
  }
  return { personal, resto };
}

/** Indemnizaciones que vencen este mes, al terminar la disponibilidad (art. 48). */
export function indemnizaciones(e: Estado): number {
  const m = e.municipio;
  if (!m) return 0;
  const c = config.municipio;
  let total = 0;
  for (const [id, mes] of Object.entries(m.cierres)) {
    if (e.mes - mes === c.mesesDeDisponibilidad) {
      total += personalDe(direccionDe(id)!) * (1 - c.temporarios) * c.mesesDeIndemnizacion;
    }
  }
  for (const [id, mes] of Object.entries(m.concesiones)) {
    if (e.mes - mes === c.mesesDeDisponibilidad + c.concesion.mesesDeLicitacion) {
      total += personalDe(direccionDe(id)!) * (1 - c.concesion.personalQuePasa) * c.mesesDeIndemnizacion;
    }
  }
  return total;
}

/** Cuánto peor atiende un área por direcciones sin conducción o cerradas. 0 o negativo. */
export function desgasteDeEstructura(e: Estado, areaId: string): number {
  const m = e.municipio;
  if (!m) return 0;
  const c = config.municipio;
  let total = 0;
  for (const cargo of removibles) {
    if (cargo.unidad !== areaId || !m.removidos.includes(cargo.id)) continue;
    const conduce = ["secretario", "director", "director general", "gerente"].includes(cargo.rango);
    if (conduce && (!cargo.direccion || enPie(e, cargo.direccion))) total -= c.desgastePorAcefalia;
  }
  for (const id of Object.keys(m.cierres)) {
    if (unidadDeDireccion(id).id === areaId) total -= c.desgastePorCierre;
  }
  return total;
}

/** Aprobación que se pierde cada mes con los servicios sin conducción o cerrados. */
export function perdidaPorServicios(e: Estado): number {
  const total = unidades.reduce((n, u) => n - desgasteDeEstructura(e, u.id), 0);
  return Math.floor(total * config.municipio.aprobacionPorDesgaste + 1e-9);
}

const no = (motivo: string): Resultado => ({ ok: false, motivo });
const acotar = (n: number) => Math.max(0, Math.min(100, n));
const con = (e: Estado, m: Partial<Municipio>, extra: Partial<Estado> = {}): Resultado => ({
  ok: true,
  estado: { ...e, ...extra, municipio: { ...municipioDe(e), ...m } },
});
const subir = (e: Estado, puntos: number) => Math.min(100, municipioDe(e).conflicto + puntos);

/** Sacar uno o varios funcionarios lo decide el intendente (Ley 1597, art. 67 inc. 14). */
export function remover(estado: Estado, ids: string[]): Resultado {
  if (estado.fin) return no("La partida ya terminó.");
  const m = municipioDe(estado);
  const elegidos = removibles.filter((c) => ids.includes(c.id) && !m.removidos.includes(c.id));
  if (elegidos.length === 0 || ids.some((id) => !removibles.some((c) => c.id === id))) {
    return no("Ese cargo no se puede remover.");
  }
  const c = config.municipio;
  const premio = (n: number) => Math.min(c.aprobacionMaxima, Math.floor(n * c.aprobacionPorCargo));
  const premiados = [...new Set([...m.premiados, ...elegidos.map((x) => x.id)])];
  const lealtades = { ...estado.lealtades };
  for (const cargo of elegidos) {
    const partido = aliadoDe(estado, cargo);
    for (const concejal of estado.concejo) {
      if (concejal.partido === partido && estado.aliados.includes(concejal.id)) {
        lealtades[concejal.id] = Math.max(0, lealtades[concejal.id] - c.lealtadPorCargoAliado);
      }
    }
  }
  return con(
    estado,
    { removidos: [...m.removidos, ...elegidos.map((x) => x.id)], premiados },
    { lealtades, aprobacion: acotar(estado.aprobacion + premio(premiados.length) - premio(m.premiados.length)) },
  );
}

/** Volver a cubrir un cargo: se paga de nuevo el sueldo y no devuelve aprobación. */
export function nombrar(estado: Estado, id: string): Resultado {
  if (!estaRemovido(estado, id)) return no("Ese cargo ya está cubierto.");
  const cargo = cargos.find((c) => c.id === id)!;
  if (cargo.direccion && !enPie(estado, cargo.direccion)) return no("Esa dirección ya no funciona.");
  return con(estado, { removidos: municipioDe(estado).removidos.filter((x) => x !== id) });
}

/** Los cargos de una dirección que desaparece quedan removidos. */
const sinCargos = (estado: Estado, direccion: string): Estado => {
  const ids = removibles.filter((c) => c.direccion === direccion && !estaRemovido(estado, c.id)).map((c) => c.id);
  if (ids.length === 0) return estado;
  const r = remover(estado, ids);
  return r.ok ? r.estado : estado;
};

/** Fusionar o cerrar direcciones lo decide el intendente (Ordenanza 7021/2024, art. 4). */
export function fusionar(estado: Estado, de: string, a: string): Resultado {
  const origen = direccionDe(de);
  const destino = direccionDe(a);
  if (!origen || !destino || de === a || !sePuedeCerrar(origen) || !sePuedeCerrar(destino)) {
    return no("Esas direcciones no se pueden fusionar.");
  }
  if (unidadDeDireccion(de) !== unidadDeDireccion(a)) return no("Tienen que ser de la misma secretaría.");
  if (!enPie(estado, de) || !enPie(estado, a)) return no("Alguna ya no funciona.");
  const e = sinCargos(estado, de);
  return con(e, { fusiones: { ...municipioDe(e).fusiones, [de]: a } });
}

export function cerrarDireccion(estado: Estado, id: string): Resultado {
  const d = direccionDe(id);
  if (!d || !sePuedeCerrar(d)) return no("Esa dirección no se puede cerrar.");
  if (!enPie(estado, id)) return no("Esa dirección ya no funciona.");
  if (Object.values(municipioDe(estado).fusiones).includes(id)) return no("Absorbió a otra: no se puede cerrar.");
  const e = sinCargos(estado, id);
  return con(e, {
    cierres: { ...municipioDe(e).cierres, [id]: e.mes },
    conflicto: subir(e, config.municipio.conflicto.cierre),
  });
}

export function noRenovarTemporarios(estado: Estado): Resultado {
  if (municipioDe(estado).temporarios !== undefined) return no("Ya no se renovaron.");
  const c = config.municipio.conflicto;
  return con(
    estado,
    { temporarios: estado.mes, conflicto: subir(estado, c.temporarios) },
    { aprobacion: acotar(estado.aprobacion - c.aprobacionPorTemporarios) },
  );
}

export function congelarVacantes(estado: Estado): Resultado {
  if (municipioDe(estado).congelado !== undefined) return no("Las vacantes ya están congeladas.");
  return con(estado, { congelado: estado.mes, conflicto: subir(estado, config.municipio.conflicto.congelar) });
}

export const costoDeRetiros = () =>
  Math.round(personalTotal() * config.municipio.retiros * config.municipio.mesesDeCostoDeRetiros);

export function retirosVoluntarios(estado: Estado): Resultado {
  if (municipioDe(estado).retiros !== undefined) return no("Los retiros ya se ofrecieron.");
  const costo = costoDeRetiros();
  if (estado.caja - costo < -config.descubiertoMaximo) return no("No alcanza la caja.");
  return con(
    estado,
    { retiros: estado.mes, conflicto: subir(estado, config.municipio.conflicto.retiros) },
    { caja: estado.caja - costo },
  );
}
