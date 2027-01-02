/** El Presupuesto 2027 de cada área, por año y por mes, en millones de pesos de 2027. Sin DOM. */
import { areas } from "../core/areas";
import { unidades } from "../core/municipio";
import { plata } from "./dom";

const unaCifra = (n: number) => Number(n.toFixed(1));

/** Las dos siempre: "$89,1 M por mes · $1.069,2 M por año". */
export const porMesYAnio = (mensual: number) =>
  `${plata(unaCifra(mensual))} por mes · ${plata(unaCifra(mensual * 12))} por año`;

/** Lo mismo cuando el dato es el del año. */
export const porAnioYMes = (anual: number) =>
  `${plata(unaCifra(anual))} por año · ${plata(unaCifra(anual / 12))} por mes`;

export interface GastoDeArea {
  id: string;
  nombre: string;
  anio: number;
  mes: number;
  /** Personal, por mes. */
  sueldos: number;
  /** Lo que no es sueldos y se ve en las áreas del juego, por mes. */
  resto: number;
  /** De ese resto, lo que no se puede mover (la Tesorería, dentro de Hacienda). */
  fijo: number;
}

const montoDe = (id: string) => areas.find((a) => a.id === id)?.monto ?? 0;

export const gastoDeAreas: GastoDeArea[] = unidades.map((u) => {
  const fijo = u.id === "hacienda" ? montoDe("tesoreria") : u.id === "concejo" ? montoDe("concejo") : 0;
  return {
    id: u.id,
    nombre: u.nombre,
    anio: u.gasto,
    mes: u.gasto / 12,
    sueldos: u.personal / 12,
    resto: u.id === "concejo" ? fijo : montoDe(u.id) + fijo,
    fijo,
  };
});

export const gastoTotal = gastoDeAreas.reduce((suma, a) => suma + a.anio, 0);

/** El total con sueldos y, aparte, lo que se puede mover. La Tesorería va dentro de Hacienda. */
export function textoDelArea(id: string): string[] {
  if (id === "tesoreria") return ["Está dentro del presupuesto de Hacienda."];
  const a = gastoDeAreas.find((x) => x.id === id);
  if (!a) return [];
  const mueve = a.resto - a.fijo;
  return [
    `Presupuesto 2027 con sueldos, en pesos de 2027: ${porAnioYMes(a.anio)}.`,
    `Sueldos: ${porMesYAnio(a.sueldos)}. Sin sueldos, lo que se puede mover: ${mueve > 0 ? porMesYAnio(mueve) : "nada"}.`,
  ];
}
