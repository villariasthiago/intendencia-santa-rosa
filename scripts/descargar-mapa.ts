/**
 * Baja el mapa de Santa Rosa desde OpenStreetMap (Overpass) a public/geo/.
 * Se corre a mano con `npm run mapa`. No forma parte del build.
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import {
  armarPoligonos,
  puntoEnPoligonos,
  puntoInterior,
  redondear,
  simplificar,
  unirEnAnillos,
  type Poligono,
  type Punto,
} from "../src/core/geo.ts";

// Node prueba cada dirección solo 250 ms: poco para un servidor en Europa.
setDefaultAutoSelectFamilyAttemptTimeout(5_000);

const SERVIDOR = "https://overpass-api.de/api/interpreter";
const CIUDAD = 3399834; // relación "Santa Rosa" (admin_level 8)
const MUNICIPIO = 3419054; // relación "Municipio de Santa Rosa" (admin_level 7)

export const CONSULTAS = {
  limites: `[out:json][timeout:50];
rel(${CIUDAD});out geom;
rel(${MUNICIPIO});map_to_area->.m;
rel(area.m)[boundary=administrative][admin_level~"^(9|10)$"];out geom;`,
  calles: `[out:json][timeout:50];
rel(${CIUDAD});map_to_area->.a;
way(area.a)[highway~"^(trunk|primary|secondary|tertiary|residential|unclassified)(_link)?$"];
out tags geom;`,
  verdeYAgua: `[out:json][timeout:50];
rel(${CIUDAD});map_to_area->.a;
(nwr(area.a)[leisure=park];nwr(area.a)[natural=water][water!=fountain];);
out geom;`,
};

type LatLon = { lat: number; lon: number };
interface Elemento {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: { type: string; role: string; geometry?: LatLon[] }[];
}

interface Feature {
  type: "Feature";
  properties: Record<string, string>;
  geometry: { type: string; coordinates: unknown };
}

const aPunto = (p: LatLon): Punto => redondear([p.lon, p.lat]);

async function consultar(consulta: string): Promise<Elemento[]> {
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await fetch(SERVIDOR, {
        method: "POST",
        headers: { "User-Agent": "osm-geojson-script/1.0" },
        body: new URLSearchParams({ data: consulta }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!respuesta.ok) throw new Error(`Overpass respondió ${respuesta.status}`);
      const json = (await respuesta.json()) as { elements: Elemento[]; remark?: string };
      if (json.remark) throw new Error(json.remark); // resultado cortado
      return json.elements;
    } catch (error) {
      if (intento === 3) throw error;
      console.warn(`Intento ${intento} falló (${String(error)}). Reintento.`);
      await new Promise((r) => setTimeout(r, intento * 8_000));
    }
  }
}

function poligonosDe(e: Elemento): Poligono[] {
  const tramos = (rol: string) =>
    (e.members ?? [])
      .filter((m) => m.type === "way" && m.role === rol && m.geometry)
      .map((m) => m.geometry!.map(aPunto));
  if (e.type === "relation") {
    return armarPoligonos(unirEnAnillos(tramos("outer")), unirEnAnillos(tramos("inner")));
  }
  const borde = (e.geometry ?? []).map(aPunto);
  const cerrado = borde.length > 3 && String(borde[0]) === String(borde[borde.length - 1]);
  return cerrado ? [[borde]] : [];
}

function superficie(poligonos: Poligono[], properties: Record<string, string>): Feature {
  return {
    type: "Feature",
    properties,
    geometry:
      poligonos.length === 1
        ? { type: "Polygon", coordinates: poligonos[0] }
        : { type: "MultiPolygon", coordinates: poligonos },
  };
}

function armarBarrios(elementos: Elemento[]): Feature[] {
  const todos = elementos
    .filter((e) => e.id !== CIUDAD && e.tags?.name)
    .map((e) => ({
      nombre: e.tags!.name,
      nivel: e.tags!.admin_level,
      poligonos: poligonosDe(e),
    }));
  const grandes = todos.filter((b) => b.nivel === "9");
  // Se dibujan aparte aunque caigan dentro de otro: tienen reclamos propios.
  const APARTE = ["Fonavi 25"];
  const sueltos = todos.filter((b) => {
    if (b.nivel !== "10") return false;
    if (APARTE.includes(b.nombre)) return true;
    const punto = puntoInterior(b.poligonos[0]);
    const contenedor = grandes.find((g) => puntoEnPoligonos(punto, g.poligonos));
    if (contenedor) console.log(`  ${b.nombre} queda dentro de ${contenedor.nombre}`);
    return !contenedor;
  });
  return [...grandes, ...sueltos]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    .map((b) => superficie(b.poligonos, { nombre: b.nombre }));
}

/** Una sola entrada por nombre de calle, para que el archivo pese poco. */
function armarCalles(elementos: Elemento[]): Feature[] {
  const porNombre = new Map<string, Punto[][]>();
  for (const e of elementos) {
    const nombre = e.tags?.name ?? "";
    const linea = simplificar((e.geometry ?? []).map(aPunto), 0.00003);
    if (!porNombre.has(nombre)) porNombre.set(nombre, []);
    porNombre.get(nombre)!.push(linea);
  }
  return [...porNombre].map(([nombre, lineas]): Feature => ({
    type: "Feature",
    properties: (nombre ? { nombre } : {}) as Record<string, string>,
    geometry: { type: "MultiLineString", coordinates: lineas },
  }));
}

function armarPlazas(elementos: Elemento[]): Feature[] {
  return elementos.flatMap((e): Feature[] => {
    if (e.tags?.leisure !== "park") return [];
    const properties: Record<string, string> = e.tags.name ? { nombre: e.tags.name } : {};
    if (e.type === "node") {
      const coordinates = aPunto({ lat: e.lat!, lon: e.lon! });
      return [{ type: "Feature", properties, geometry: { type: "Point", coordinates } }];
    }
    const poligonos = poligonosDe(e);
    return poligonos.length ? [superficie(poligonos, properties)] : [];
  });
}

function armarAgua(elementos: Elemento[]): Feature[] {
  return elementos.flatMap((e): Feature[] => {
    if (e.tags?.natural !== "water") return [];
    const poligonos = poligonosDe(e);
    return poligonos.length
      ? [superficie(poligonos, e.tags.name ? { nombre: e.tags.name } : {})]
      : [];
  });
}

const limites = await consultar(CONSULTAS.limites);
// Overpass da pocos turnos por usuario: como mucho dos consultas a la vez.
const [calles, verdeYAgua] = await Promise.all([
  consultar(CONSULTAS.calles),
  consultar(CONSULTAS.verdeYAgua),
]);

const ciudad = limites.find((e) => e.id === CIUDAD);
if (!ciudad) throw new Error("No llegó el límite de la ciudad");

const residencial = /^(residential|unclassified)/;
const capas: Record<string, Feature[]> = {
  limite: [superficie(poligonosDe(ciudad), { nombre: ciudad.tags!.name })],
  barrios: armarBarrios(limites),
  "calles-principales": armarCalles(calles.filter((e) => !residencial.test(e.tags!.highway))),
  "calles-residenciales": armarCalles(calles.filter((e) => residencial.test(e.tags!.highway))),
  agua: armarAgua(verdeYAgua),
  plazas: armarPlazas(verdeYAgua),
};

// Si algo vino incompleto no se pisa ningún archivo.
const minimos: Record<string, number> = {
  limite: 1,
  barrios: 50,
  "calles-principales": 20,
  "calles-residenciales": 100,
  agua: 3,
  plazas: 30,
};
for (const [nombre, minimo] of Object.entries(minimos)) {
  if (capas[nombre].length < minimo) {
    throw new Error(`Capa ${nombre} incompleta: ${capas[nombre].length} elementos`);
  }
}

const carpeta = new URL("../public/geo/", import.meta.url);
await mkdir(carpeta, { recursive: true });
for (const [nombre, features] of Object.entries(capas)) {
  const texto = JSON.stringify({ type: "FeatureCollection", features });
  await writeFile(new URL(`${nombre}.tmp`, carpeta), texto);
  console.log(`${nombre}: ${features.length} elementos, ${Math.round(texto.length / 1024)} KB`);
}
for (const nombre of Object.keys(capas)) {
  await rename(new URL(`${nombre}.tmp`, carpeta), new URL(`${nombre}.geojson`, carpeta));
}
