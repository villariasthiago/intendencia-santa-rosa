/**
 * Arma public/maqueta/cuadras.json: las cuadras de tierra de cada barrio, cortadas en las esquinas.
 * Se corre con `npm run mapa:cuadras`, después de bajar el mapa. No usa la red.
 */
import { readFile, writeFile } from "node:fs/promises";
import type { Poligono } from "../src/core/geo.ts";
import { armarCuadras } from "../src/maqueta/cuadras.ts";

const raiz = new URL("../", import.meta.url);
const leer = async (ruta: string) => JSON.parse(await readFile(new URL(ruta, raiz), "utf8"));

const entorno = await leer("public/maqueta/entorno.json");
const barrios = (await leer("public/geo/barrios.geojson")).features.map((f: any) => ({
  nombre: f.properties.nombre as string,
  poligonos: (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as Poligono[],
}));

const cuadras = armarCuadras(entorno.calles, barrios);
const { fuente, descargado } = entorno;
await writeFile(new URL("public/maqueta/cuadras.json", raiz), JSON.stringify({ fuente, descargado, cuadras }));

const porBarrio = new Map<string, number>();
for (const c of cuadras) porBarrio.set(c.barrio, (porBarrio.get(c.barrio) ?? 0) + 1);
// Las reglas del juego solo necesitan cuántas hay por barrio.
await writeFile(
  new URL("src/data/cuadras-por-barrio.json", raiz),
  `${JSON.stringify(Object.fromEntries([...porBarrio].sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`,
);
console.log(`${cuadras.length} cuadras de tierra en ${porBarrio.size} de ${barrios.length} barrios`);
console.log([...porBarrio].sort((a, b) => b[1] - a[1]).map(([b, n]) => `${b}: ${n}`).join(", "));
