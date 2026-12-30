import L from "leaflet";
import type { FeatureCollection } from "geojson";
import "leaflet/dist/leaflet.css";
import { puntoDeZona,
  puntoEnBarrio, puntoEnPoligonos, type Poligono } from "../core/geo";
import type { Marcador } from "./marcadores";

const CAPAS = [
  "limite",
  "barrios",
  "agua",
  "plazas",
  "zonas",
  "calles-residenciales",
  "calles-principales",
] as const;
type Capa = (typeof CAPAS)[number];

const ZOOM_CALLES_CHICAS = 14;
const PLAZA_SIN_NOMBRE = "Plaza o parque sin nombre en OSM";

/** Calles, vías y nombres reales. La dirección y la atribución son las que pide OpenStreetMap. */
const MAPA_REAL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

const BARRIO: L.PathOptions = { color: "#777", weight: 1, fillColor: "#fff", fillOpacity: 1 };
const BARRIO_ELEGIDO: L.PathOptions = {
  color: "#000",
  weight: 3,
  fillColor: "#ffd54a",
  fillOpacity: 1,
};
const PLAZA: L.PathOptions = {
  color: "#2f6b2f",
  weight: 1,
  opacity: 1,
  fillColor: "#9fd09f",
  fillOpacity: 1,
};
const ZONA: L.PathOptions = {
  color: "#2f6b2f",
  weight: 2,
  opacity: 1,
  fillColor: "#2f6b2f",
  fillOpacity: 0,
};
const VIA: L.PathOptions = { color: "#333", weight: 4, opacity: 0.8, dashArray: "8 5" };
const ZONA_ELEGIDA: L.PathOptions = { color: "#000", weight: 4, opacity: 1 };

// Sobre el mapa real los barrios son solo un borde, para que se lean las calles de abajo.
const BARRIO_REAL: L.PathOptions = { ...BARRIO, color: "#444", weight: 1.5, fillOpacity: 0 };
const BARRIO_REAL_ELEGIDO: L.PathOptions = { ...BARRIO_ELEGIDO, fillOpacity: 0.35 };
// Invisibles, pero se pueden tocar.
const PLAZA_REAL: L.PathOptions = { opacity: 0, fillOpacity: 0 };

export interface Eleccion {
  barrio?: string;
  plaza?: string;
  /** Lugar que no es un barrio: la laguna, el Parque Lineal o las vías. */
  zona?: string;
}

export interface Mapa {
  barrios: string[];
  zonas: string[];
  elegirZona(nombre: string): void;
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
    maxZoom: 18,
  });
  mapa.attributionControl.addAttribution(
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores de OpenStreetMap</a>',
  );

  let real = true;
  const fondo = L.tileLayer(MAPA_REAL, { maxZoom: 19 });

  const ejido = L.geoJSON(datos.limite, {
    interactive: false,
    style: { color: "#444", weight: 2, fillColor: "#f2f2f2", fillOpacity: 1 },
  }).addTo(mapa);

  const barrios = new Map<string, L.Polygon>();
  const zonas = new Map<string, L.Polyline>();
  let barrioElegido: string | undefined;
  let zonaElegida: string | undefined;

  const estiloDeBarrio = (elegido: boolean) =>
    real
      ? elegido
        ? BARRIO_REAL_ELEGIDO
        : BARRIO_REAL
      : elegido
        ? BARRIO_ELEGIDO
        : BARRIO;
  const estiloDeZona = (nombre: string) =>
    zonas.get(nombre) instanceof L.Polygon ? ZONA : VIA;

  function marcar(barrio: string | undefined, zona?: string) {
    if (barrioElegido) barrios.get(barrioElegido)?.setStyle(estiloDeBarrio(false));
    if (zonaElegida) zonas.get(zonaElegida)?.setStyle(estiloDeZona(zonaElegida));
    barrioElegido = barrio;
    zonaElegida = zona;
    if (barrio) barrios.get(barrio)?.setStyle(estiloDeBarrio(true));
    if (zona) zonas.get(zona)?.setStyle(ZONA_ELEGIDA);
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

  // Las islas de la laguna cuentan como parte de la zona: se mira solo el borde de afuera.
  const bordesDeZonas = datos.zonas.features.map(
    (f) => [f.properties!.nombre as string, poligonosDe(f).map(([borde]) => [borde])] as const,
  );

  function zonaEn({ lng, lat }: L.LatLng): string | undefined {
    return bordesDeZonas.find(([, p]) => puntoEnPoligonos([lng, lat], p))?.[0];
  }

  function tocar(e: L.LeafletMouseEvent, plaza?: string, tocada?: string) {
    const barrio = barrioEn(e.latlng);
    const zona = tocada ?? zonaEn(e.latlng);
    marcar(barrio, zona);
    alElegir({ barrio, plaza, zona });
    L.DomEvent.stopPropagation(e);
  }

  L.geoJSON(datos.barrios, {
    style: () => estiloDeBarrio(false),
    onEachFeature: (f, capa) => {
      barrios.set(f.properties.nombre, capa as L.Polygon);
      capa.on("click", (e) => tocar(e));
    },
  }).addTo(mapa);

  const agua = L.geoJSON(datos.agua, {
    interactive: false,
    style: { color: "#2b6f9e", weight: 1, fillColor: "#a5cfe8", fillOpacity: 1 },
  }).addTo(mapa);

  const capaDeZonas = L.geoJSON(datos.zonas, {
    onEachFeature: (f, capa) => {
      const nombre: string = f.properties.nombre;
      const linea = capa as L.Polyline;
      zonas.set(nombre, linea);
      linea.setStyle(estiloDeZona(nombre));
      linea.on("click", (e) => tocar(e, undefined, nombre));
    },
  }).addTo(mapa);

  const plazas = L.geoJSON(datos.plazas, {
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
  });

  // Las calles chicas solo se ven de cerca, siempre debajo de las principales.
  function actualizarCalles() {
    if (real || mapa.getZoom() < ZOOM_CALLES_CHICAS) {
      callesChicas.remove();
    } else if (!mapa.hasLayer(callesChicas)) {
      callesChicas.addTo(mapa);
      callesPrincipales.eachLayer((c) => (c as L.Polyline).bringToFront());
    }
  }

  const botonDeFondo = L.DomUtil.create("button", "cambiar-fondo");
  botonDeFondo.type = "button";
  L.DomEvent.disableClickPropagation(botonDeFondo);

  /** El mapa simple se dibuja con los archivos del repo: anda aunque falle OpenStreetMap. */
  function usarMapaReal(si: boolean) {
    real = si;
    for (const capa of [ejido, agua, callesPrincipales]) {
      if (real) capa.remove();
      else capa.addTo(mapa);
    }
    if (real) fondo.addTo(mapa);
    else fondo.remove();
    for (const [nombre, capa] of barrios) capa.setStyle(estiloDeBarrio(nombre === barrioElegido));
    plazas.setStyle(real ? PLAZA_REAL : PLAZA);
    // Las capas que se vuelven a agregar quedan arriba: se restituye el orden.
    if (!real) {
      ejido.bringToBack();
      callesPrincipales.bringToFront();
    }
    capaDeZonas.bringToFront();
    plazas.bringToFront();
    botonDeFondo.textContent = real ? "Mapa simple" : "Mapa real";
    actualizarCalles();
  }

  let cargoAlguna = false;
  fondo.on("tileload", () => (cargoAlguna = true));
  fondo.on("tileerror", () => {
    if (real && !cargoAlguna) usarMapaReal(false);
  });
  botonDeFondo.addEventListener("click", () => usarMapaReal(!real));
  const control = new L.Control({ position: "topright" });
  control.onAdd = () => botonDeFondo;
  control.addTo(mapa);

  const ciudad = L.geoJSON(datos.limite).getBounds();
  // Encuadre inicial: la mancha urbana, sin los bordes rurales del ejido.
  const centro = barrios.get("Centro")?.getBounds().getCenter() ?? ciudad.getCenter();
  mapa.setView(centro, 13);
  mapa.setMaxBounds(ciudad.pad(0.2));
  mapa.setMinZoom(mapa.getBoundsZoom(ciudad));
  mapa.on("zoomend", actualizarCalles);
  usarMapaReal(true);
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
    const zonaDe = new Map(datos.zonas.features.map((f) => [f.properties!.nombre, f.geometry]));
    const ubicables = lista.filter((m) => geometrias.has(m.barrio) || zonaDe.has(m.barrio));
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
        const poligonos = geometrias.get(m.barrio);
        const [lng, lat] = poligonos
          ? puntoEnBarrio(poligonos, m.semilla)
          : puntoDeZona(zonaDe.get(m.barrio) as any, m.semilla);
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
    zonas: [...zonas.keys()],
    elegirZona(nombre) {
      const capa = zonas.get(nombre);
      if (!capa) return;
      marcar(undefined, nombre);
      mapa.fitBounds(capa.getBounds(), { maxZoom: 16, padding: [24, 24] });
      alElegir({ zona: nombre });
    },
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
