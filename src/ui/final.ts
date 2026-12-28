/** Pantalla final: puntaje desglosado, veredicto y última tapa. */
import { config } from "../core/config";
import { desglosar, deuda, obrasTerminadas } from "../core/puntaje";
import type { Estado, Fin } from "../core/tipos";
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
