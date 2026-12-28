import L from "leaflet";
import type { FeatureCollection } from "geojson";
import "leaflet/dist/leaflet.css";
import { puntoEnPoligonos, type Poligono } from "../core/geo";

const CAPAS = [
  "limite",
  "barrios",
  "agua",
  "plazas",
  "calles-residenciales",
  "calles-principales",
] as const;
type Capa = (typeof CAPAS)[number];

const ZOOM_CALLES_CHICAS = 14;
const PLAZA_SIN_NOMBRE = "Plaza o parque sin nombre en OSM";

const BARRIO: L.PathOptions = { color: "#777", weight: 1, fillColor: "#fff", fillOpacity: 1 };
const BARRIO_ELEGIDO: L.PathOptions = {
  color: "#000",
  weight: 3,
  fillColor: "#ffd54a",
  fillOpacity: 1,
};
const PLAZA: L.PathOptions = { color: "#2f6b2f", weight: 1, fillColor: "#9fd09f", fillOpacity: 1 };

export interface Eleccion {
  barrio?: string;
  plaza?: string;
}

export interface Mapa {
  barrios: string[];
  elegirBarrio(nombre: string): void;
}

async function cargar(capa: Capa): Promise<FeatureCollection> {
  const respuesta = await fetch(`${import.meta.env.BASE_URL}geo/${capa}.geojson`);
  if (!respuesta.ok) throw new Error(`No se pudo cargar ${capa}: ${respuesta.status}`);
  return respuesta.json();
}

export async function crearMapa(
  contenedor: HTMLElement,
  alElegir: (eleccion: Eleccion) => void,
): Promise<Mapa> {
  const colecciones = await Promise.all(CAPAS.map(cargar));
  const datos = Object.fromEntries(CAPAS.map((c, i) => [c, colecciones[i]])) as Record<
    Capa,
    FeatureCollection
  >;

  contenedor.replaceChildren();
  const mapa = L.map(contenedor, {
    renderer: L.canvas({ tolerance: 6 }),
    zoomSnap: 0.25,
    maxZoom: 17,
  });
  mapa.attributionControl.addAttribution(
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores de OpenStreetMap</a>',
  );

  L.geoJSON(datos.limite, {
    interactive: false,
    style: { color: "#444", weight: 2, fillColor: "#f2f2f2", fillOpacity: 1 },
  }).addTo(mapa);

  const barrios = new Map<string, L.Polygon>();
  let elegido: L.Polygon | undefined;

  function marcar(nombre: string | undefined) {
    elegido?.setStyle(BARRIO);
    elegido = nombre ? barrios.get(nombre) : undefined;
    elegido?.setStyle(BARRIO_ELEGIDO);
  }

  function barrioEn({ lng, lat }: L.LatLng): string | undefined {
    return datos.barrios.features.find((f) => {
      const g = f.geometry;
      if (g.type !== "Polygon" && g.type !== "MultiPolygon") return false;
      const poligonos = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      return puntoEnPoligonos([lng, lat], poligonos as Poligono[]);
    })?.properties?.nombre;
  }

  function tocar(e: L.LeafletMouseEvent, plaza?: string) {
    const barrio = barrioEn(e.latlng);
    marcar(barrio);
    alElegir({ barrio, plaza });
    L.DomEvent.stopPropagation(e);
  }

  L.geoJSON(datos.barrios, {
    style: BARRIO,
    onEachFeature: (f, capa) => {
      barrios.set(f.properties.nombre, capa as L.Polygon);
      capa.on("click", (e) => tocar(e));
    },
  }).addTo(mapa);

  L.geoJSON(datos.agua, {
    interactive: false,
    style: { color: "#2b6f9e", weight: 1, fillColor: "#a5cfe8", fillOpacity: 1 },
  }).addTo(mapa);

  L.geoJSON(datos.plazas, {
    style: PLAZA,
    pointToLayer: (_f, latlng) => L.circleMarker(latlng, { ...PLAZA, radius: 4 }),
    onEachFeature: (f, capa) => {
      capa.on("click", (e) => tocar(e, f.properties.nombre ?? PLAZA_SIN_NOMBRE));
    },
  }).addTo(mapa);

  const callesChicas = L.geoJSON(datos["calles-residenciales"], {
    interactive: false,
    style: { color: "#a8a8a8", weight: 1 },
  });
  const callesPrincipales = L.geoJSON(datos["calles-principales"], {
    interactive: false,
    style: { color: "#555", weight: 1.5 },
  }).addTo(mapa);

  // Las calles chicas solo se ven de cerca, siempre debajo de las principales.
  function actualizarCalles() {
    if (mapa.getZoom() < ZOOM_CALLES_CHICAS) {
      callesChicas.remove();
    } else if (!mapa.hasLayer(callesChicas)) {
      callesChicas.addTo(mapa);
      callesPrincipales.eachLayer((c) => (c as L.Polyline).bringToFront());
    }
  }

  const ciudad = L.geoJSON(datos.limite).getBounds();
  // Encuadre inicial: la mancha urbana, sin los bordes rurales del ejido.
  const centro = barrios.get("Centro")?.getBounds().getCenter() ?? ciudad.getCenter();
  mapa.setView(centro, 13);
  mapa.setMaxBounds(ciudad.pad(0.2));
  mapa.setMinZoom(mapa.getBoundsZoom(ciudad));
  mapa.on("zoomend", actualizarCalles);
  actualizarCalles();
  new ResizeObserver(() => mapa.invalidateSize()).observe(contenedor);

  return {
    barrios: [...barrios.keys()],
    elegirBarrio(nombre) {
      marcar(nombre);
      const capa = barrios.get(nombre);
      if (capa) mapa.fitBounds(capa.getBounds(), { maxZoom: 15, padding: [24, 24] });
      alElegir({ barrio: capa ? nombre : undefined });
    },
  };
}
