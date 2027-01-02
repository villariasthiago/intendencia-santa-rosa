/** Pantalla final: puntaje desglosado, veredicto y última tapa. */
import { config } from "../core/config";
import { desglosar, deuda, obrasTerminadas } from "../core/puntaje";
import { antesYDespues, type Reeleccion } from "../core/reeleccion";
import { partidos, type Estado, type Fin } from "../core/tipos";
import { tapa } from "./diario";
import { crear, plata } from "./dom";

const FINALES: Record<Fin["motivo"], string> = {
  caja: "La caja estuvo en rojo dos meses seguidos. Te intervinieron la municipalidad.",
  aprobacion: "La aprobación se derrumbó. Tuviste que dejar el cargo.",
  mandato: "Terminaste tu mandato.",
};

const VEREDICTOS: [number, string][] = [
  [80, "Gestión sobresaliente"],
  [65, "Buena gestión"],
  [45, "Gestión aceptable"],
  [0, "Gestión floja"],
];

const nombreDe = (id: string) => partidos.find((p) => p.id === id)?.nombre ?? "Tu lista";
const porciento = (n: number) => `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

function tablaDe(filas: string[][]) {
  const tabla = crear("table");
  for (const celdas of filas) {
    const fila = tabla.insertRow();
    for (const texto of celdas) fila.insertCell().textContent = texto;
  }
  return tabla;
}

function reeleccion(r: Reeleccion): HTMLElement[] {
  const aliados = r.aliados.map(nombreDe).join(", ");
  return [
    crear("p", r.gano ? "Ganaste la reelección." : "Perdiste la reelección.", "puntaje"),
    tablaDe(r.candidaturas.map((c) => [nombreDe(c.id), porciento(c.porcentaje)])),
    crear("p", aliados ? `Fuiste en alianza con ${aliados}.` : "Fuiste sin aliados."),
    crear("p", "Lo que sumó o restó tu gestión, en puntos (ficticio):"),
    tablaDe(r.gestion.map((g) => [g.nombre, conSigno(g.puntos)])),
    ...(r.electorado ? electorado(r.electorado) : []),
  ];
}

const conSigno = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("es-AR")}`;

function electorado(e: NonNullable<Reeleccion["electorado"]>): HTMLElement[] {
  const costo = e.abstencion
    ? `Parte de tu electorado se quedó en su casa: ${conSigno(-e.abstencion)} puntos de voto.`
    : "Tu electorado te votó completo.";
  return [
    crear("p", `Tu electorado: ${e.valor} de 100. ${costo}`),
    crear("p", "Qué medidas sumaron y cuáles restaron (ficticio):"),
    tablaDe(e.detalle.map((f) => [f.nombre, conSigno(f.puntos)])),
  ];
}

function comparacion(estado: Estado) {
  const c = antesYDespues(estado);
  const fila = (nombre: string, [antes, despues]: number[], ver: (n: number) => string) => [
    nombre,
    ver(antes),
    ver(despues),
  ];
  const pesos = (n: number) => plata(Math.round(n));
  return tablaDe([
    ["", "Recibiste", "Dejás"],
    fila("Gasto fijo por mes, a precios de 2027", c.gasto, pesos),
    fila("Tasas, promedio", c.tasas, porciento),
    fila("Funcionarios", c.cargos, String),
    fila("Caja", c.caja, pesos),
    fila("Deuda", c.deuda, pesos),
  ]);
}

export function resultado(estado: Estado) {
  const fin = estado.fin!;
  const caja = crear("div", "", "final");
  caja.append(crear("h2", FINALES[fin.motivo]));

  if (fin.motivo === "mandato") {
    const d = desglosar(estado);
    const { pesos } = config.puntaje;
    caja.append(
      crear("p", `${fin.puntaje} de 100`, "puntaje"),
      crear("p", VEREDICTOS.find(([minimo]) => fin.puntaje >= minimo)![1], "estado"),
    );
    const tabla = crear("table");
    const partes: [string, number, number][] = [
      ["Aprobación", d.aprobacion, pesos.aprobacion],
      ["Caja sin deuda", d.caja, pesos.caja],
      ["Obras terminadas", d.obras, pesos.obras],
      ["Reclamos resueltos", d.reclamos, pesos.reclamos],
    ];
    for (const [nombre, puntos, maximo] of partes) {
      const fila = tabla.insertRow();
      fila.insertCell().textContent = nombre;
      fila.insertCell().textContent = `${Math.round(puntos)} / ${maximo}`;
    }
    caja.append(tabla);
    if (fin.reeleccion) caja.firstElementChild!.after(...reeleccion(fin.reeleccion));
    caja.append(crear("h3", "Cómo lo recibiste y cómo lo dejás"), comparacion(estado));
  }

  const datos = crear("ul");
  datos.append(
    crear("li", `Meses gobernados: ${estado.mes}.`),
    crear("li", `Aprobación final: ${estado.aprobacion}%.`),
    crear("li", `Caja final: ${plata(estado.caja)}. Deuda: ${plata(deuda(estado))}.`),
    crear("li", `Reclamos resueltos: ${estado.reclamosResueltos}.`),
    crear("li", `Obras terminadas (las grandes valen más): ${obrasTerminadas(estado)}.`),
  );
  caja.append(datos, tapa(estado.resumen!, fin));
  return caja;
}
