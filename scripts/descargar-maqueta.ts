/**
 * Baja los datos de la maqueta 3D a public/maqueta/. Se corre con `npm run mapa:3d`.
 *   edificios/:   contornos de Overture Maps, en sectores
 *   indice.json:  qué sectores hay, de dónde salieron y el control por barrio
 *   entorno.json: calles (con su superficie) y espacios verdes de OpenStreetMap
 * Necesita Python 3. No toca public/geo/.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { fileURLToPath } from "node:url";
import type { Poligono } from "../src/core/geo.ts";
import { controlar } from "../src/maqueta/control.ts";
import { compactarEdificios, porSectores } from "../src/maqueta/edificios.ts";
import { armarEntorno, type Calle, type ElementoOsm } from "../src/maqueta/entorno.ts";
import { ZONA } from "../src/maqueta/zona.ts";

setDefaultAutoSelectFamilyAttemptTimeout(5_000);

const [oeste, sur, este, norte] = ZONA;
const CAJA_OSM = `${sur},${oeste},${norte},${este}`;

const raiz = new URL("../", import.meta.url);
const carpeta = new URL("public/maqueta/", raiz);
const cache = new URL("node_modules/.cache/mapa/", raiz);
const ruta = (nombre: string, base = cache) => fileURLToPath(new URL(nombre, base));

const hoy = () => new Date().toISOString().slice(0, 10);

async function guardar(nombre: string, datos: object) {
  const texto = JSON.stringify(datos);
  await writeFile(new URL(`${nombre}.tmp`, carpeta), texto);
  await rename(new URL(`${nombre}.tmp`, carpeta), new URL(nombre, carpeta));
  return Math.round(texto.length / 1024);
}

async function leerBarrios() {
  const texto = await readFile(new URL("public/geo/barrios.geojson", raiz), "utf8");
  return JSON.parse(texto).features.map((f: any) => ({
    nombre: f.properties.nombre as string,
    poligonos: (f.geometry.type === "Polygon"
      ? [f.geometry.coordinates]
      : f.geometry.coordinates) as Poligono[],
  }));
}

function correr(programa: string, argumentos: string[], ayuda: string): string {
  const r = spawnSync(programa, argumentos, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (r.status !== 0) throw new Error(ayuda);
  return r.stdout.trim();
}

async function bajarEdificios(calles: Calle[]) {
  const herramienta = ruta("python/bin/overturemaps");
  if (!existsSync(herramienta)) {
    console.log("Preparo la herramienta de Overture (unos 300 MB, una sola vez)…");
    correr(
      "python3",
      ["-m", "venv", ruta("python")],
      "No se pudo preparar Python. En Ubuntu: sudo apt install python3-venv",
    );
    correr(
      ruta("python/bin/pip"),
      ["install", "--quiet", "overturemaps==2.2.1"],
      "No se pudo instalar overturemaps.",
    );
  }
  console.log("Bajo los edificios de Overture. Puede tardar unos minutos…");
  const version = correr(
    herramienta,
    ["releases", "latest"],
    "No se pudo consultar la versión de Overture.",
  );
  const crudo = ruta("edificios.geojson");
  correr(
    herramienta,
    ["download", `--bbox=${ZONA.join(",")}`, "-f", "geojson", "-t", "building", "-r", version, "-o", crudo],
    "Falló la descarga de Overture.",
  );
  const { features } = JSON.parse(await readFile(crudo, "utf8"));
  const { edificios, conAltura } = compactarEdificios(features);
  if (edificios.length === 0) throw new Error("Overture no devolvió edificios en esta zona.");
  console.log(`  ${edificios.length} edificios; ${conAltura} con altura informada`);

  const sectores = porSectores(edificios);
  // Se arma aparte y se cambia al final: si algo falla, queda la versión anterior.
  await rm(new URL("edificios.tmp/", carpeta), { recursive: true, force: true });
  await mkdir(new URL("edificios.tmp/", carpeta), { recursive: true });
  let total = 0;
  let mayor = 0;
  for (const [sector, lista] of sectores) {
    const texto = JSON.stringify(lista);
    await writeFile(new URL(`edificios.tmp/${sector}.json`, carpeta), texto);
    total += texto.length;
    mayor = Math.max(mayor, texto.length);
  }
  await rm(new URL("edificios/", carpeta), { recursive: true, force: true });
  await rename(new URL("edificios.tmp/", carpeta), new URL("edificios/", carpeta));
  // Archivos de la primera prueba, que ya no se usan.
  await rm(new URL("edificios.geojson", carpeta), { force: true });
  await rm(new URL("entorno.geojson", carpeta), { force: true });
  console.log(
    `  ${sectores.size} sectores, ${Math.round(total / 1024)} KB en total; el mayor, ${Math.round(mayor / 1024)} KB`,
  );

  const barrios = controlar(await leerBarrios(), edificios, calles);
  await guardar("indice.json", {
    fuente: `Overture Maps ${version}`,
    descargado: hoy(),
    edificios: edificios.length,
    conAltura,
    sectores: [...sectores.keys()],
  });
  informar(barrios);
}

function informar(barrios: ReturnType<typeof controlar>) {
  const cortados = barrios.filter((b) => b.cortado).map((b) => b.barrio);
  const vacios = barrios.filter((b) => b.casas === 0).map((b) => b.barrio);
  console.log(`\nControl por barrio (${barrios.length}):`);
  console.log(`  Cortados: ${cortados.join(", ") || "ninguno"}`);
  console.log(`  Sin casas: ${vacios.join(", ") || "ninguno"}`);
  const km = (campo: "tierra" | "firme" | "sinDato") =>
    Math.round(barrios.reduce((s, b) => s + b[campo], 0));
  console.log(
    `  Calles: ${km("tierra")} km de tierra, ${km("firme")} km pavimentadas, ${km("sinDato")} km sin dato`,
  );
  const dudosos = barrios
    .filter((b) => b.sinDato > 0.3 * (b.tierra + b.firme + b.sinDato))
    .sort((a, b) => b.sinDato - a.sinDato)
    .map((b) => `${b.barrio} (${b.sinDato.toFixed(1)} km)`);
  console.log(`  Con muchas calles sin dato: ${dudosos.join(", ") || "ninguno"}`);
}

const CONSULTA = `[out:json][timeout:90];
(
  way(${CAJA_OSM})[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|road|track|service|pedestrian|footway|path|cycleway)(_link)?$"];
  way(${CAJA_OSM})[leisure~"^(park|pitch|garden|playground)$"];
  way(${CAJA_OSM})[landuse~"^(grass|forest|recreation_ground)$"];
  way(${CAJA_OSM})[natural~"^(wood|scrub)$"];
);
out geom;`;

async function bajarEntorno(): Promise<Calle[]> {
  console.log("Bajo calles y espacios verdes de OpenStreetMap…");
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "User-Agent": "osm-geojson-script/1.0" },
        body: new URLSearchParams({ data: CONSULTA }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!respuesta.ok) throw new Error(`Overpass respondió ${respuesta.status}`);
      const json = (await respuesta.json()) as { elements: ElementoOsm[]; remark?: string };
      if (json.remark) throw new Error(json.remark);
      const { calles, verdes } = armarEntorno(json.elements);
      if (calles.length === 0) throw new Error("No llegaron calles");
      const peso = await guardar("entorno.json", {
        fuente: "OpenStreetMap",
        descargado: hoy(),
        calles,
        verdes,
      });
      console.log(`  ${calles.length} tramos de calle y ${verdes.length} espacios verdes, ${peso} KB`);
      return calles;
    } catch (error) {
      if (intento === 3) throw error;
      console.warn(`  Intento ${intento} falló (${String(error)}). Reintento.`);
      await new Promise((r) => setTimeout(r, intento * 8_000));
    }
  }
}

await mkdir(carpeta, { recursive: true });
await mkdir(cache, { recursive: true });
try {
  await bajarEdificios(await bajarEntorno());
} catch (error) {
  console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
