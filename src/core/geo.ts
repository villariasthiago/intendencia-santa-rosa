import { azar } from "./azar.ts";

/** Geometría pura sobre coordenadas GeoJSON: [longitud, latitud]. */
export type Punto = [number, number];
export type Anillo = Punto[];
/** El primer anillo es el borde exterior; los demás son huecos. */
export type Poligono = Anillo[];

const igual = (a: Punto, b: Punto) => a[0] === b[0] && a[1] === b[1];

/** Une tramos sueltos, en cualquier orden y sentido, en anillos cerrados. */
export function unirEnAnillos(tramos: Punto[][]): Anillo[] {
  const libres = tramos.filter((t) => t.length > 1).map((t) => [...t]);
  const anillos: Anillo[] = [];
  while (libres.length > 0) {
    const anillo = libres.shift()!;
    while (!igual(anillo[0], anillo[anillo.length - 1])) {
      const fin = anillo[anillo.length - 1];
      const i = libres.findIndex((t) => igual(t[0], fin) || igual(t[t.length - 1], fin));
      if (i < 0) throw new Error(`Anillo abierto en ${fin.join(",")}`);
      const [siguiente] = libres.splice(i, 1);
      if (!igual(siguiente[0], fin)) siguiente.reverse();
      anillo.push(...siguiente.slice(1));
    }
    anillos.push(anillo);
  }
  return anillos;
}

export function puntoEnAnillo([x, y]: Punto, anillo: Anillo): boolean {
  let adentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) adentro = !adentro;
  }
  return adentro;
}

export function puntoEnPoligonos(punto: Punto, poligonos: Poligono[]): boolean {
  return poligonos.some(
    ([borde, ...huecos]) =>
      puntoEnAnillo(punto, borde) && !huecos.some((h) => puntoEnAnillo(punto, h)),
  );
}

/** Asigna cada hueco al borde exterior que lo contiene. */
export function armarPoligonos(bordes: Anillo[], huecos: Anillo[]): Poligono[] {
  const poligonos: Poligono[] = bordes.map((b) => [b]);
  for (const hueco of huecos) {
    poligonos.find(([borde]) => puntoEnAnillo(hueco[0], borde))?.push(hueco);
  }
  return poligonos;
}

/** Un punto que cae seguro dentro del polígono, aunque sea cóncavo. */
export function puntoInterior(poligono: Poligono): Punto {
  const ys = poligono[0].map((p) => p[1]);
  const y = (Math.min(...ys) + Math.max(...ys)) / 2 + 1e-7;
  const cortes: number[] = [];
  for (const anillo of poligono) {
    for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
      const [xi, yi] = anillo[i];
      const [xj, yj] = anillo[j];
      if (yi > y !== yj > y) cortes.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
    }
  }
  cortes.sort((a, b) => a - b);
  let mejor = 0;
  for (let i = 2; i + 1 < cortes.length; i += 2) {
    if (cortes[i + 1] - cortes[i] > cortes[mejor + 1] - cortes[mejor]) mejor = i;
  }
  return [(cortes[mejor] + cortes[mejor + 1]) / 2, y];
}

export function redondear([x, y]: Punto): Punto {
  return [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5];
}

/** Douglas-Peucker: saca puntos que se apartan menos que la tolerancia (en grados). */
export function simplificar(linea: Punto[], tolerancia: number): Punto[] {
  if (linea.length < 3) return linea;
  const [ax, ay] = linea[0];
  const [bx, by] = linea[linea.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const largo2 = dx * dx + dy * dy;
  let maxima = 0;
  let indice = 0;
  for (let i = 1; i < linea.length - 1; i++) {
    const [px, py] = linea[i];
    const t = largo2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / largo2)) : 0;
    const distancia = Math.hypot(px - ax - t * dx, py - ay - t * dy);
    if (distancia > maxima) {
      maxima = distancia;
      indice = i;
    }
  }
  if (maxima <= tolerancia) return [linea[0], linea[linea.length - 1]];
  return [
    ...simplificar(linea.slice(0, indice + 1), tolerancia).slice(0, -1),
    ...simplificar(linea.slice(indice), tolerancia),
  ];
}

/** Un punto dentro del barrio: la misma semilla da siempre el mismo. */
export function puntoEnBarrio(poligonos: Poligono[], semilla: number): Punto {
  const caja = ([borde]: Poligono) => {
    const xs = borde.map((p) => p[0]);
    const ys = borde.map((p) => p[1]);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    return { x0, y0, ancho: Math.max(...xs) - x0, alto: Math.max(...ys) - y0 };
  };
  const area = (p: Poligono) => caja(p).ancho * caja(p).alto;
  const mayor = poligonos.reduce((a, b) => (area(b) > area(a) ? b : a));
  const { x0, y0, ancho, alto } = caja(mayor);
  for (let i = 0; i < 40; i++) {
    const [u, s1] = azar(semilla);
    const [v, s2] = azar(s1);
    semilla = s2;
    // Se deja un margen del 15% para no caer sobre las calles del borde.
    const punto: Punto = [x0 + ancho * (0.15 + 0.7 * u), y0 + alto * (0.15 + 0.7 * v)];
    if (puntoEnPoligonos(punto, [mayor])) return punto;
  }
  return puntoInterior(mayor);
}

/** Punto de una zona: dentro del contorno o, si es un trazado, sobre su tramo más largo. */
export function puntoDeZona(
  geometria: { type: string; coordinates: any },
  semilla: number,
): Punto {
  const { type, coordinates } = geometria;
  if (type === "Polygon") return puntoEnBarrio([coordinates], semilla);
  if (type === "MultiPolygon") return puntoEnBarrio(coordinates, semilla);
  const lineas: Punto[][] = type === "LineString" ? [coordinates] : coordinates;
  const larga = lineas.reduce((a, b) => (b.length > a.length ? b : a));
  return larga[semilla % larga.length];
}
