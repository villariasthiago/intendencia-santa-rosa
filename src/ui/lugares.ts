/** Qué barrio o zona hay en un punto, y dónde va cada marcador. Sin DOM: lo usan las dos vistas. */
import type { Feature } from "geojson";
import { puntoDeZona, puntoEnBarrio, puntoInterior, puntoEnPoligonos, type Poligono, type Punto } from "../core/geo";
import { superficie } from "../maqueta/edificios";

export function poligonosDe({ geometry: g }: Feature): Poligono[] {
  if (g.type === "Polygon") return [g.coordinates as Poligono];
  return g.type === "MultiPolygon" ? (g.coordinates as Poligono[]) : [];
}

export function crearLugares(barrios: Feature[], zonas: Feature[]) {
  const poligonos = new Map(barrios.map((f) => [f.properties!.nombre as string, poligonosDe(f)]));
  const geometrias = new Map(zonas.map((f) => [f.properties!.nombre as string, f.geometry]));
  // Las islas de la laguna cuentan como parte de la zona: se mira solo el borde de afuera.
  const bordes = zonas.map(
    (f) => [f.properties!.nombre as string, poligonosDe(f).map(([borde]) => [borde])] as const,
  );

  return {
    barrios: [...poligonos.keys()],
    zonas: [...geometrias.keys()],
    barrioEn: (punto: Punto) =>
      [...poligonos].find(([, p]) => puntoEnPoligonos(punto, p))?.[0],
    zonaEn: (punto: Punto) => bordes.find(([, p]) => puntoEnPoligonos(punto, p))?.[0],
    /** Dónde va el nombre de un barrio: adentro de su parte más grande. */
    centroDe(nombre: string): Punto | undefined {
      const partes = poligonos.get(nombre);
      if (!partes?.length) return undefined;
      return puntoInterior(partes.reduce((a, b) => (superficie(b[0]) > superficie(a[0]) ? b : a)));
    },
    /** Punto de un marcador; los de toda la ciudad o de lugares sin ubicación no tienen. */
    puntoDe(lugar: string, semilla: number): Punto | undefined {
      const barrio = poligonos.get(lugar);
      if (barrio) return puntoEnBarrio(barrio, semilla);
      const zona = geometrias.get(lugar);
      return zona && puntoDeZona(zona as any, semilla);
    },
  };
}
