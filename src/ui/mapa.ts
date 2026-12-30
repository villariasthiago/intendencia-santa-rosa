import L from "leaflet";
import type { FeatureCollection } from "geojson";
import "leaflet/dist/leaflet.css";
import { puntoEnBarrio, puntoEnPoligonos, type Poligono } from "../core/geo";
import type { Marcador } from "./marcadores";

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
  /** Resalta el barrio y, salvo que se pida lo contrario, acerca el mapa. */
  elegirBarrio(nombre: string, acercar?: boolean): void;
  mostrarMarcadores(lista: Marcador[], elegido: string | undefined, alTocar: Tocar): void;
  /** Mueve el mapa para que se vean todos los marcadores. */
  encuadrarMarcadores(): void;
  irAMarcador(clave: string): void;
}

type Tocar = (marcador: Marcador) => void;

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

  function poligonosDe(f: (typeof datos.barrios.features)[number]): Poligono[] {
    const g = f.geometry;
    if (g.type !== "Polygon" && g.type !== "MultiPolygon") return [];
    return (g.type === "Polygon" ? [g.coordinates] : g.coordinates) as Poligono[];
  }
  const geometrias = new Map<string, Poligono[]>(
    datos.barrios.features.map((f) => [f.properties!.nombre, poligonosDe(f)]),
  );

  function barrioEn({ lng, lat }: L.LatLng): string | undefined {
    return [...geometrias].find(([, p]) => puntoEnPoligonos([lng, lat], p))?.[0];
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

  const puestos = new Map<string, { pin: L.Marker; firma: string }>();

  function icono(m: Marcador, elegido: boolean) {
    const figura = document.createElement("span");
    figura.textContent = m.icono;
    figura.setAttribute("aria-hidden", "true");
    return L.divIcon({
      className: `pin ${m.clase}${elegido ? " elegido" : ""}`,
      html: figura,
      iconSize: [44, 44],
    });
  }

  function mostrarMarcadores(lista: Marcador[], elegido: string | undefined, alTocar: Tocar) {
    // Los de toda la ciudad o de barrios sin ubicación no llevan marcador.
    const ubicables = lista.filter((m) => geometrias.has(m.barrio));
    const vigentes = new Set(ubicables.map((m) => m.clave));
    for (const [clave, { pin }] of puestos) {
      if (vigentes.has(clave)) continue;
      pin.remove();
      puestos.delete(clave);
    }
    for (const m of ubicables) {
      const marcado = m.clave === elegido;
      const firma = `${m.clase}|${m.texto}|${marcado}`;
      let puesto = puestos.get(m.clave);
      if (puesto?.firma === firma) continue;
      if (!puesto) {
        const [lng, lat] = puntoEnBarrio(geometrias.get(m.barrio)!, m.semilla);
        const pin = L.marker([lat, lng], { icon: icono(m, marcado) }).addTo(mapa);
        puesto = { pin, firma };
        puestos.set(m.clave, puesto);
      } else {
        puesto.pin.setIcon(icono(m, marcado));
        puesto.firma = firma;
      }
      puesto.pin.off("click").on("click", () => alTocar(m));
      puesto.pin.setZIndexOffset((marcado ? 10 : m.orden) * 1000);
      const elemento = puesto.pin.getElement()!;
      elemento.title = m.texto;
      elemento.setAttribute("aria-label", m.texto);
      // Leaflet hace enfocable el marcador, pero no lo activa con el teclado.
      elemento.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        alTocar(m);
      };
    }
  }

  return {
    barrios: [...barrios.keys()],
    mostrarMarcadores,
    encuadrarMarcadores() {
      if (puestos.size === 0) return;
      const limites = L.latLngBounds([...puestos.values()].map((p) => p.pin.getLatLng()));
      mapa.fitBounds(limites, { maxZoom: 14, padding: [28, 28] });
    },
    irAMarcador(clave) {
      const puesto = puestos.get(clave);
      if (puesto) mapa.setView(puesto.pin.getLatLng(), Math.max(mapa.getZoom(), 15));
    },
    elegirBarrio(nombre, acercar = true) {
      marcar(nombre);
      const capa = barrios.get(nombre);
      if (capa && acercar) mapa.fitBounds(capa.getBounds(), { maxZoom: 15, padding: [24, 24] });
      alElegir({ barrio: capa ? nombre : undefined });
    },
  };
}
