/** Calles y espacios verdes de OpenStreetMap, con lo justo para dibujarlos. */
import { redondear, simplificar, type Punto } from "../core/geo.ts";

export interface ElementoOsm {
  type: string;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}
export interface Calle {
  type: "Feature";
  /** a: ancho en metros. s: "tierra", "firme" o nada si OpenStreetMap no lo dice. n: nombre. */
  properties: { k: "calle" | "sendero"; a: number; s?: "tierra" | "firme"; n?: string };
  geometry: { type: "LineString"; coordinates: Punto[] };
}
interface Verde {
  type: "Feature";
  properties: { k: "parque" | "cancha" | "monte" };
  geometry: { type: "Polygon"; coordinates: Punto[][] };
}

/** Valores sin pavimentar según la wiki de OpenStreetMap (Key:surface). */
const DE_TIERRA =
  /^(unpaved|compacted|fine_gravel|gravel|rock|pebblestone|ground|dirt|earth|soil|grass|mud|sand|clay|woodchips)([/:;].*)?$/;

export function superficieDe(tags: Record<string, string>): "tierra" | "firme" | undefined {
  if (!tags.surface) return undefined;
  return DE_TIERRA.test(tags.surface) ? "tierra" : "firme";
}

/** Una avenida de dos manos separadas viene como dos líneas: cada una mide la mitad. */
export function anchoDe(tags: Record<string, string>): number {
  const tipo = tags.highway;
  if (/^(pedestrian|footway|path|cycleway)$/.test(tipo)) return 2.5;
  if (/_link$/.test(tipo)) return 5;
  if (/^(service|track)$/.test(tipo)) return 4;
  const carriles = Number.parseInt(tags.lanes ?? "", 10);
  if (carriles > 0 && carriles < 9) return Math.max(6, carriles * 3.3);
  const unaMano = tags.oneway === "yes";
  if (/^(motorway|trunk|primary|secondary)$/.test(tipo)) return unaMano ? 7 : 12;
  return 7.5;
}

export function armarEntorno(elementos: ElementoOsm[]) {
  const calles: Calle[] = [];
  const verdes: Verde[] = [];
  for (const { tags = {}, geometry = [] } of elementos) {
    const linea = geometry.map((p): Punto => redondear([p.lon, p.lat]));
    if (linea.length < 2) continue;
    if (tags.highway) {
      const s = superficieDe(tags);
      const sendero = /^(pedestrian|footway|path|cycleway)$/.test(tags.highway);
      calles.push({
        type: "Feature",
        properties: {
          k: sendero ? "sendero" : "calle",
          a: Math.round(anchoDe(tags) * 10) / 10,
          ...(s && { s }),
          ...(tags.name && { n: tags.name }),
        },
        geometry: { type: "LineString", coordinates: simplificar(linea, 0.000008) },
      });
    } else if (linea.length > 3 && String(linea[0]) === String(linea.at(-1))) {
      const monte = tags.natural || tags.landuse === "forest";
      verdes.push({
        type: "Feature",
        properties: { k: tags.leisure === "pitch" ? "cancha" : monte ? "monte" : "parque" },
        geometry: { type: "Polygon", coordinates: [linea] },
      });
    }
  }
  return { calles, verdes };
}

/**
 * OpenStreetMap corta cada calle en tramos cortos, donde el nombre no entra.
 * Une los que tienen el mismo nombre y se tocan en la punta.
 */
export function unirPorNombre(calles: Calle[]): { nombre: string; linea: Punto[] }[] {
  const porNombre = new Map<string, Punto[][]>();
  for (const { properties, geometry } of calles) {
    if (!properties.n) continue;
    if (!porNombre.has(properties.n)) porNombre.set(properties.n, []);
    porNombre.get(properties.n)!.push(geometry.coordinates);
  }
  const unidas: { nombre: string; linea: Punto[] }[] = [];
  for (const [nombre, tramos] of porNombre) {
    const libres = [...tramos];
    while (libres.length > 0) {
      let linea = [...libres.shift()!];
      for (let cambio = true; cambio; ) {
        cambio = false;
        for (let i = 0; i < libres.length; i++) {
          const t = libres[i];
          const [inicio, fin] = [String(linea[0]), String(linea.at(-1))];
          const [a, b] = [String(t[0]), String(t.at(-1))];
          if (a === fin) linea = [...linea, ...t.slice(1)];
          else if (b === fin) linea = [...linea, ...[...t].reverse().slice(1)];
          else if (b === inicio) linea = [...t.slice(0, -1), ...linea];
          else if (a === inicio) linea = [...[...t].reverse().slice(0, -1), ...linea];
          else continue;
          libres.splice(i, 1);
          cambio = true;
          break;
        }
      }
      unidas.push({ nombre, linea });
    }
  }
  return unidas;
}
