/**
 * Baja de OpenStreetMap las zonas que no son barrios: Laguna Don Tomás, Parque Lineal y vías.
 * Se corre a mano con `npm run mapa:zonas`. No toca los demás archivos de public/geo/.
 */
import { readFile, rename, writeFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import {
  armarPoligonos,
  puntoEnPoligonos,
  redondear,
  simplificar,
  unirEnAnillos,
  type Poligono,
  type Punto,
} from "../src/core/geo.ts";

setDefaultAutoSelectFamilyAttemptTimeout(5_000);

const SERVIDOR = "https://overpass-api.de/api/interpreter";
const CIUDAD = 3399834;

export const CONSULTA = `[out:json][timeout:50];
rel(${CIUDAD});map_to_area->.a;
(
  way(area.a)[railway~"^(rail|disused|abandoned)$"];
  wr(area.a)[name~"don tom[aá]s|parque lineal",i][~"^(leisure|natural|landuse)$"~"."];
);
out geom;`;

type LatLon = { lat: number; lon: number };
interface Elemento {
  type: "way" | "relation";
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: { type: string; role: string; geometry?: LatLon[] }[];
}

const aPunto = (p: LatLon): Punto => redondear([p.lon, p.lat]);

async function consultar(): Promise<Elemento[]> {
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await fetch(SERVIDOR, {
        method: "POST",
        headers: { "User-Agent": "osm-geojson-script/1.0" },
        body: new URLSearchParams({ data: CONSULTA }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!respuesta.ok) throw new Error(`Overpass respondió ${respuesta.status}`);
      const json = (await respuesta.json()) as { elements: Elemento[]; remark?: string };
      if (json.remark) throw new Error(json.remark);
      return json.elements;
    } catch (error) {
      if (intento === 3) throw error;
      console.warn(`Intento ${intento} falló (${String(error)}). Reintento.`);
      await new Promise((r) => setTimeout(r, intento * 8_000));
    }
  }
}

function poligonosDe(e: Elemento): Poligono[] {
  if (e.type === "relation") {
    const tramos = (rol: string) =>
      (e.members ?? [])
        .filter((m) => m.type === "way" && m.role === rol && m.geometry)
        .map((m) => m.geometry!.map(aPunto));
    return armarPoligonos(unirEnAnillos(tramos("outer")), unirEnAnillos(tramos("inner")));
  }
  const borde = (e.geometry ?? []).map(aPunto);
  return borde.length > 3 && String(borde[0]) === String(borde.at(-1)) ? [[borde]] : [];
}

function area(poligonos: Poligono[]): number {
  const deAnillo = (a: Punto[]) =>
    Math.abs(a.slice(1).reduce((s, [x, y], i) => s + a[i][0] * y - x * a[i][1], 0)) / 2;
  return poligonos.reduce((s, [borde]) => s + deAnillo(borde), 0);
}

const elementos = await consultar();
const conNombre = (patron: RegExp) =>
  elementos.filter((e) => patron.test(e.tags?.name ?? "")).map((e) => ({ e, p: poligonosDe(e) }))
    .filter(({ p }) => p.length > 0);

// La laguna y su parque se superponen: queda el contorno más grande.
const laguna = conNombre(/don tom[aá]s/i).sort((a, b) => area(b.p) - area(a.p));
const lineal = conNombre(/parque lineal/i);
// Overpass devuelve cada vía entera: se recorta al límite de la ciudad.
const archivoDeLimite = new URL("../public/geo/limite.geojson", import.meta.url);
const { geometry: limite } = JSON.parse(await readFile(archivoDeLimite, "utf8")).features[0];
const ciudad: Poligono[] =
  limite.type === "Polygon" ? [limite.coordinates] : limite.coordinates;

function recortar(linea: Punto[]): Punto[][] {
  const tramos: Punto[][] = [[]];
  for (const punto of linea) {
    if (puntoEnPoligonos(punto, ciudad)) tramos.at(-1)!.push(punto);
    else if (tramos.at(-1)!.length) tramos.push([]);
  }
  return tramos.filter((t) => t.length > 1);
}

const vias = elementos
  .filter((e) => e.type === "way" && e.tags?.railway && e.geometry)
  .flatMap((e) => recortar(e.geometry!.map(aPunto)))
  .map((tramo) => simplificar(tramo, 0.00003));

for (const { e, p } of [...laguna, ...lineal]) {
  const lons = p.flatMap(([borde]) => borde.map((x) => x[0]));
  console.log(`${e.tags!.name}: longitud ${Math.min(...lons)} a ${Math.max(...lons)}`);
}
console.log(`Vías: ${vias.length} tramos`);
if (!laguna.length || !lineal.length || !vias.length) {
  throw new Error("Falta una zona en OpenStreetMap: no se cambió ningún archivo.");
}

const zona = (nombre: string, type: string, coordinates: unknown) => ({
  type: "Feature",
  properties: { nombre },
  geometry: { type, coordinates },
});
const features = [
  zona("Laguna Don Tomás", "MultiPolygon", laguna[0].p),
  zona("Parque Lineal", "MultiPolygon", lineal.flatMap(({ p }) => p)),
  zona("Vías del ferrocarril", "MultiLineString", vias),
];
const destino = new URL("../public/geo/zonas.geojson", import.meta.url);
const temporal = new URL("../public/geo/zonas.tmp", import.meta.url);
await writeFile(temporal, JSON.stringify({ type: "FeatureCollection", features }));
await rename(temporal, destino);
console.log("Listo: public/geo/zonas.geojson");
