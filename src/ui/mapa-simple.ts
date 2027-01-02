/** Mapa simple 2D, dibujado con los GeoJSON del repo: para equipos sin WebGL. */
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Punto } from "../core/geo";
import {
  cargarGeo,
  COLOR_DE_CUADRA,
  corrimiento,
  crearRotulo,
  PLAZA_SIN_NOMBRE,
  vestirMarcador,
  type CrearVista,
  type EstadoDeCuadra,
} from "./vista";

const ZOOM_CALLES_CHICAS = 14;

const BARRIO: L.PathOptions = { color: "#777", weight: 1, fillColor: "#fff", fillOpacity: 1 };
const BARRIO_ELEGIDO: L.PathOptions = { color: "#000", weight: 3, fillColor: "#ffd54a", fillOpacity: 1 };
const PLAZA: L.PathOptions = { color: "#2f6b2f", weight: 1, fillColor: "#9fd09f", fillOpacity: 1 };
const ZONA: L.PathOptions = { color: "#2f6b2f", weight: 2, opacity: 1, fillOpacity: 0 };
const VIA: L.PathOptions = { color: "#333", weight: 4, opacity: 0.8, dashArray: "8 5" };
const ZONA_ELEGIDA: L.PathOptions = { color: "#000", weight: 4, opacity: 1 };

const aLatLng = ([lon, lat]: Punto) => L.latLng(lat, lon);

export const crearVistaSimple: CrearVista = async (contenedor, capas, alTocar) => {
  const [limite, agua, chicas, principales] = await Promise.all(
    ["limite", "agua", "calles-residenciales", "calles-principales"].map(cargarGeo),
  );
  const mapa = L.map(contenedor, {
    renderer: L.canvas({ tolerance: 6 }),
    zoomSnap: 0.25,
    maxZoom: 18,
    zoomControl: false,
  });
  L.control.zoom({ position: "topright" }).addTo(mapa);
  mapa.attributionControl.addAttribution(
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores de OpenStreetMap</a>',
  );
  const tocar = (e: L.LeafletMouseEvent, plaza?: string, zona?: string) => {
    L.DomEvent.stopPropagation(e);
    alTocar({ punto: [e.latlng.lng, e.latlng.lat], plaza, zona });
  };
  mapa.on("click", (e) => tocar(e));

  L.geoJSON(limite, {
    interactive: false,
    style: { color: "#444", weight: 2, fillColor: "#f2f2f2", fillOpacity: 1 },
  }).addTo(mapa);

  const barrios = new Map<string, L.Polygon>();
  L.geoJSON(capas.barrios, {
    style: BARRIO,
    onEachFeature: (f, capa) => {
      barrios.set(f.properties.nombre, capa as L.Polygon);
      capa.on("click", (e) => tocar(e));
    },
  }).addTo(mapa);
  L.geoJSON(agua, {
    interactive: false,
    style: { color: "#2b6f9e", weight: 1, fillColor: "#a5cfe8", fillOpacity: 1 },
  }).addTo(mapa);
  const callesChicas = L.geoJSON(chicas, { interactive: false, style: { color: "#a8a8a8", weight: 1 } });
  const callesPrincipales = L.geoJSON(principales, {
    interactive: false,
    style: { color: "#555", weight: 1.5 },
  }).addTo(mapa);

  const zonas = new Map<string, L.Polyline>();
  const estiloDeZona = (capa: L.Polyline) => (capa instanceof L.Polygon ? ZONA : VIA);
  L.geoJSON(capas.zonas, {
    onEachFeature: (f, capa) => {
      const linea = capa as L.Polyline;
      zonas.set(f.properties.nombre, linea);
      linea.setStyle(estiloDeZona(linea));
      linea.on("click", (e) => tocar(e, undefined, f.properties.nombre));
    },
  }).addTo(mapa);
  L.geoJSON(capas.plazas, {
    style: PLAZA,
    pointToLayer: (_f, latlng) => L.circleMarker(latlng, { ...PLAZA, radius: 4 }),
    onEachFeature: (f, capa) => {
      capa.on("click", (e) => tocar(e, f.properties.nombre ?? PLAZA_SIN_NOMBRE));
    },
  }).addTo(mapa);

  const cuadras = L.featureGroup().addTo(mapa);

  // Las calles chicas solo se ven de cerca, siempre debajo de las principales.
  function actualizarCalles() {
    if (mapa.getZoom() < ZOOM_CALLES_CHICAS) callesChicas.remove();
    else if (!mapa.hasLayer(callesChicas)) {
      callesChicas.addTo(mapa);
      callesPrincipales.eachLayer((c) => (c as L.Polyline).bringToFront());
      cuadras.eachLayer((c) => (c as L.Polyline).bringToFront());
    }
  }

  const ciudad = L.geoJSON(limite).getBounds();
  // Encuadre inicial: la mancha urbana, sin los bordes rurales del ejido.
  const centro = barrios.get("Centro")?.getBounds().getCenter() ?? ciudad.getCenter();
  mapa.setView(centro, 13);
  mapa.setMaxBounds(ciudad.pad(0.2));
  mapa.setMinZoom(mapa.getBoundsZoom(ciudad));
  mapa.on("zoomend", actualizarCalles);
  actualizarCalles();
  const observador = new ResizeObserver(() => mapa.invalidateSize());
  observador.observe(contenedor);

  const pines = new Map<string, { pin: L.Marker; firma: string }>();
  let barrioElegido: string | undefined;
  let zonaElegida: string | undefined;

  const cartelDelBarrio = crearRotulo();
  const rotulo = L.marker([0, 0], {
    icon: L.divIcon({ className: "sin-tamano", html: cartelDelBarrio, iconSize: [0, 0] }),
    interactive: false,
    keyboard: false,
    zIndexOffset: 9000,
  });

  let tapado = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
  /** Corre el mapa para que el centro quede en la parte libre. */
  const centrar = () =>
    mapa.panBy([(tapado.derecha - tapado.izquierda) / 2, (tapado.abajo - tapado.arriba) / 2], {
      animate: false,
    });

  return {
    margenes(nuevo) {
      tapado = nuevo;
    },
    centrar,
    resaltar(barrio, zona) {
      if (barrioElegido) barrios.get(barrioElegido)?.setStyle(BARRIO);
      const anterior = zonaElegida ? zonas.get(zonaElegida) : undefined;
      anterior?.setStyle(estiloDeZona(anterior));
      barrioElegido = barrio;
      zonaElegida = zona;
      if (barrio) barrios.get(barrio)?.setStyle(BARRIO_ELEGIDO);
      if (zona) zonas.get(zona)?.setStyle(ZONA_ELEGIDA);
    },
    rotular(nombre, punto) {
      if (!nombre || !punto) return void rotulo.remove();
      cartelDelBarrio.firstElementChild!.textContent = nombre;
      rotulo.setLatLng(aLatLng(punto)).addTo(mapa);
      const { x } = mapa.latLngToContainerPoint(aLatLng(punto));
      const hasta = mapa.getContainer().clientWidth - tapado.derecha;
      const dx = corrimiento(x, cartelDelBarrio.offsetWidth, tapado.izquierda, hasta);
      cartelDelBarrio.style.marginLeft = `${dx}px`;
    },
    pintarCuadras(datos) {
      cuadras.clearLayers();
      for (const f of datos.features) {
        const { id, e } = f.properties as { id: string; e: EstadoDeCuadra };
        const linea = (f.geometry as unknown as { coordinates: Punto[] }).coordinates.map(aLatLng);
        L.polyline(linea, { color: COLOR_DE_CUADRA[e], weight: e === "tierra" ? 3 : 6, opacity: 1 })
          .on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            alTocar({ punto: [ev.latlng.lng, ev.latlng.lat], cuadra: id });
          })
          .addTo(cuadras);
      }
    },
    acercarA(puntos, zoomMaximo, margen) {
      mapa.fitBounds(L.latLngBounds(puntos.map(aLatLng)), {
        maxZoom: zoomMaximo,
        paddingTopLeft: [tapado.izquierda + margen, tapado.arriba + margen],
        paddingBottomRight: [tapado.derecha + margen, tapado.abajo + margen],
      });
    },
    zoom: () => mapa.getZoom(),
    irA(punto) {
      mapa.setView(aLatLng(punto), Math.max(mapa.getZoom(), 15), { animate: false });
      centrar();
    },
    poner(m, punto, elegido, alTocarlo) {
      const firma = `${m.clase}|${m.texto}|${elegido}`;
      let puesto = pines.get(m.clave);
      if (!puesto) {
        const icono = L.divIcon({ className: "pin", iconSize: [44, 44] });
        puesto = { pin: L.marker(aLatLng(punto), { icon: icono }).addTo(mapa), firma: "" };
        pines.set(m.clave, puesto);
      }
      const elemento = puesto.pin.getElement()!;
      if (puesto.firma !== firma) {
        vestirMarcador(elemento, m, elegido);
        puesto.firma = firma;
      }
      elemento.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        alTocarlo();
      };
      puesto.pin.off("click").on("click", alTocarlo);
      puesto.pin.setZIndexOffset((elegido ? 10 : m.orden) * 1000);
    },
    quitar(clave) {
      pines.get(clave)?.pin.remove();
      pines.delete(clave);
    },
    destruir() {
      observador.disconnect();
      mapa.remove();
    },
  };
};
