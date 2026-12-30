/** Revisa barrio por barrio que la descarga esté completa. */
import { puntoEnPoligonos, type Poligono, type Punto } from "../core/geo.ts";
import type { Edificio } from "./edificios.ts";
import type { Calle } from "./entorno.ts";
import { ZONA } from "./zona.ts";

export interface Control {
  barrio: string;
  /** Algún punto del barrio queda fuera de la zona descargada. */
  cortado: boolean;
  casas: number;
  /** Kilómetros de calle según lo que informa OpenStreetMap. */
  tierra: number;
  firme: number;
  sinDato: number;
}

const kilometros = ([ax, ay]: Punto, [bx, by]: Punto) =>
  Math.hypot((bx - ax) * 111.32 * Math.cos((ay * Math.PI) / 180), (by - ay) * 111.32);

export function controlar(
  barrios: { nombre: string; poligonos: Poligono[] }[],
  edificios: Edificio[],
  calles: Calle[],
): Control[] {
  const [oeste, sur, este, norte] = ZONA;
  const cajas = barrios.map(({ nombre, poligonos }) => {
    const puntos = poligonos.flatMap(([borde]) => borde);
    const xs = puntos.map((p) => p[0]);
    const ys = puntos.map((p) => p[1]);
    const caja = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const control: Control = {
      barrio: nombre,
      cortado: caja[0] < oeste || caja[1] < sur || caja[2] > este || caja[3] > norte,
      casas: 0,
      tierra: 0,
      firme: 0,
      sinDato: 0,
    };
    return { poligonos, caja, control };
  });
  // Puede haber más de uno: Fonavi 25 está dentro de otro barrio.
  const barriosEn = (p: Punto) =>
    cajas
      .filter(
        ({ caja: [x0, y0, x1, y1], poligonos }) =>
          p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && puntoEnPoligonos(p, poligonos),
      )
      .map(({ control }) => control);
  for (const e of edificios) {
    for (const c of barriosEn(e.geometry.coordinates[0][0])) c.casas++;
  }
  for (const { properties, geometry } of calles) {
    if (properties.k !== "calle") continue;
    for (let i = 1; i < geometry.coordinates.length; i++) {
      const a = geometry.coordinates[i - 1];
      const b = geometry.coordinates[i];
      for (const c of barriosEn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) {
        c[properties.s ?? "sinDato"] += kilometros(a, b);
      }
    }
  }
  return cajas.map(({ control }) => control);
}
