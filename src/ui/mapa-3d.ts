/** Mapa 3D del juego: calles y edificios reales, cargados por sectores. */
import type { Feature, FeatureCollection } from "geojson";
import * as maplibre from "maplibre-gl";
import type { ExpressionSpecification, LayerSpecification } from "maplibre-gl";
import archivoAuxiliar from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Poligono, Punto } from "../core/geo";
import { plantar } from "../maqueta/arboles";
import { abrirSector, superficie, type Compacto } from "../maqueta/edificios";
import { unirPorNombre, type Calle } from "../maqueta/entorno";
import { sectorDe, sectoresEn, ZONA } from "../maqueta/zona";
import { poligonosDe as poligonosDeUno } from "./lugares";
import { cargarGeo, COLOR_DE_CUADRA, corrimiento, crearRotulo, PLAZA_SIN_NOMBRE, vestirMarcador, type CrearVista, type Vista } from "./vista";

// MapLibre prepara los datos en segundo plano con un archivo aparte, que Vite tiene que publicar.
maplibre.setWorkerUrl(archivoAuxiliar);

const [OESTE, SUR, ESTE, NORTE] = ZONA;
/** Cuántos sectores con casas se mantienen a la vez: menos en el celular. */
const SECTORES_A_LA_VEZ = window.innerWidth < 800 ? 14 : 40;
const ZOOM_DE_CASAS = 13.5;

interface Indice {
  edificios: number;
  sectores: string[];
}
interface Entorno {
  calles: Calle[];
  verdes: Feature[];
}

const INICIO = { centro: [-64.2905, -36.6203] as [number, number], zoom: 15.6, giro: -25 };
const CARTELES: [string, [number, number]][] = [
  ["Parque Lineal", [-64.2799, -36.6143]],
  ["Laguna Don Tomás", [-64.3115, -36.6205]],
];
const TECHOS = ["#b5532f", "#c98a54", "#d9cdb8", "#8f9a8c", "#a8a39b", "#7d5a4a"];
const PAREDES = ["#efe3cd", "#e6d3b3", "#f3ede1", "#d8d5c7", "#e9dccb", "#dfc9b0"];
const COLOR_DE_CALLE = { tierra: "#b08d5b", firme: "#5f5e5d", sinDato: "#a39c92" };
const COPAS = ["#6f8f3f", "#58793a", "#8c9a45"];

const coleccion = (features: Feature[]): FeatureCollection => ({
  type: "FeatureCollection",
  features,
});

/** Si un archivo falta, Vite responde con el HTML del sitio: eso también es un error. */
async function leer<T>(archivo: string): Promise<T> {
  const r = await fetch(`${import.meta.env.BASE_URL}${archivo}`);
  if (!r.ok || r.headers.get("content-type")?.includes("html")) throw new Error(`Falta ${archivo}`);
  return r.json();
}

const poligonosDe = (features: Feature[]): Poligono[] => features.flatMap(poligonosDeUno);

/** Ancho en metros reales, que crece con el zoom. */
function metros(ancho: ExpressionSpecification | number): ExpressionSpecification {
  const pixelesPorMetro = (z: number) => (512 * 2 ** z) / (40_075_016 * Math.cos(0.639));
  const en = (z: number) => ["*", ancho, pixelesPorMetro(z)] as ExpressionSpecification;
  return ["interpolate", ["exponential", 2], ["zoom"], 10, en(10), 20, en(20)];
}

const porIndice = (campo: string, colores: string[]) =>
  [
    "match",
    ["get", campo],
    ...colores.slice(1).flatMap((c, i) => [i + 1, c]),
    colores[0],
  ] as unknown as ExpressionSpecification;

const ANCHO: ExpressionSpecification = ["get", "a"];

/** Todo lo que va al ras del piso. Las casas y los árboles se agregan arriba, por sector. */
const NINGUNO: ExpressionSpecification = ["==", ["get", "nombre"], ""];

function capasDelPiso(): LayerSpecification[] {
  const union = { "line-cap": "round", "line-join": "round" } as const;
  const esCalle: ExpressionSpecification = ["==", ["get", "k"], "calle"];
  return [
    { id: "suelo", type: "background", paint: { "background-color": "#dfd6b4" } },
    {
      id: "verdes",
      type: "fill",
      source: "verdes",
      paint: {
        "fill-color": ["match", ["get", "k"], "cancha", "#7fae5e", "monte", "#8fa562", "#a9c17a"],
      },
    },
    {
      id: "agua",
      type: "fill",
      source: "agua",
      paint: { "fill-color": ["case", ["has", "cuenco"], "#93a877", "#6fa3b5"] },
    },
    {
      id: "orilla",
      type: "line",
      source: "agua",
      paint: {
        "line-color": ["case", ["has", "cuenco"], "#7d8f63", "#c9b98a"],
        "line-width": metros(4),
      },
    },
    {
      id: "veredas",
      type: "line",
      source: "calles",
      filter: esCalle,
      layout: union,
      minzoom: 14,
      paint: { "line-color": "#cfc8b8", "line-width": metros(["+", ANCHO, 3]) },
    },
    {
      id: "senderos",
      type: "line",
      source: "calles",
      filter: ["!", esCalle],
      layout: union,
      minzoom: 14,
      paint: { "line-color": "#e8dcc0", "line-width": metros(2.5) },
    },
    {
      id: "calles",
      type: "line",
      source: "calles",
      filter: esCalle,
      layout: union,
      paint: {
        "line-color": [
          "match",
          ["get", "s"],
          "tierra",
          COLOR_DE_CALLE.tierra,
          "firme",
          COLOR_DE_CALLE.firme,
          COLOR_DE_CALLE.sinDato,
        ],
        "line-width": metros(ANCHO),
      },
    },
    {
      id: "balasto",
      type: "line",
      source: "vias",
      layout: union,
      paint: { "line-color": "#8d8374", "line-width": metros(4) },
    },
    {
      id: "durmientes",
      type: "line",
      source: "vias",
      minzoom: 15,
      paint: {
        "line-color": "#4a3b2f",
        "line-width": metros(2.4),
        "line-dasharray": [0.25, 0.4],
      },
    },
    ...[-0.8, 0.8].map(
      (lado): LayerSpecification => ({
        id: `riel${lado}`,
        type: "line",
        source: "vias",
        minzoom: 15,
        paint: {
          "line-color": "#d5d5d5",
          "line-width": metros(0.25),
          "line-offset": metros(lado),
        },
      }),
    ),
    {
      id: "barrios",
      type: "line",
      source: "barrios",
      paint: { "line-color": "#6b5f45", "line-width": 1, "line-opacity": 0.6 },
    },
    {
      id: "barrio-elegido",
      type: "fill",
      source: "barrios",
      filter: NINGUNO,
      paint: { "fill-color": "#ffd54a", "fill-opacity": 0.45 },
    },
    {
      id: "barrio-elegido-borde",
      type: "line",
      source: "barrios",
      filter: NINGUNO,
      paint: { "line-color": "#000", "line-width": 3 },
    },
    ...[
      ["cuadras-borde", 1.8, "#2b2b2b"] as const,
      ["cuadras", 1, ["match", ["get", "e"], ...Object.entries(COLOR_DE_CUADRA).flat(), "#000"]] as const,
    ].map(
      ([id, ancho, color]): LayerSpecification => ({
        id,
        type: "line",
        source: "cuadras",
        layout: union,
        paint: {
          "line-color": color as unknown as ExpressionSpecification,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.5 * ancho, 15, 4 * ancho, 19, 22 * ancho],
        },
      }),
    ),
    {
      id: "zonas",
      type: "line",
      source: "zonas",
      filter: ["!=", ["geometry-type"], "LineString"],
      paint: { "line-color": "#2f6b2f", "line-width": 2 },
    },
    {
      id: "zona-elegida",
      type: "line",
      source: "zonas",
      filter: NINGUNO,
      paint: { "line-color": "#000", "line-width": 4 },
    },
    // Invisibles: sirven para saber qué se tocó.
    { id: "zonas-toque", type: "line", source: "zonas", paint: { "line-width": 24, "line-opacity": 0 } },
    {
      id: "plazas-toque",
      type: "fill",
      source: "plazas",
      paint: { "fill-opacity": 0 },
    },
    {
      id: "plazas-punto",
      type: "circle",
      source: "plazas",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-radius": 10, "circle-opacity": 0 },
    },
    {
      // Acostado sobre la calle, como pintado en el piso.
      id: "nombres",
      type: "symbol",
      source: "nombres",
      minzoom: 15,
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 260,
        "text-field": ["get", "n"],
        "text-font": ["sans-serif"],
        "text-size": ["interpolate", ["exponential", 1.6], ["zoom"], 15, 10, 17, 16, 19, 34],
        "text-pitch-alignment": "map",
        "text-rotation-alignment": "map",
        "text-max-angle": 30,
        "text-padding": 4,
      },
      paint: { "text-color": "#fff", "text-halo-color": "#2b2b2b", "text-halo-width": 1.4 },
    },
  ];
}

const COLOR_DE_ARBOL: ExpressionSpecification = [
  "case",
  ["==", ["get", "p"], "tronco"],
  "#6b4f35",
  porIndice("t", COPAS),
];

function agregarSector(mapa: maplibre.Map, sector: string, casas: Feature[], arboles: Feature[]) {
  const volumen = (id: string, data: Feature[], color: any, base: any, altura: any) => {
    const fuente = id === "techos" ? `paredes:${sector}` : `${id}:${sector}`;
    if (id !== "techos") {
      mapa.addSource(fuente, { type: "geojson", data: coleccion(data), tolerance: 0.2 });
    }
    mapa.addLayer({
      id: `${id}:${sector}`,
      type: "fill-extrusion",
      source: fuente,
      minzoom: id === "arboles" ? 15 : ZOOM_DE_CASAS,
      paint: {
        "fill-extrusion-color": color,
        "fill-extrusion-base": base,
        "fill-extrusion-height": altura,
      },
    });
  };
  const h = ["get", "h"];
  volumen("paredes", casas, porIndice("c", PAREDES), 0, h);
  volumen("techos", casas, porIndice("c", TECHOS), h, ["+", h, 0.5]);
  if (arboles.length > 0) volumen("arboles", arboles, COLOR_DE_ARBOL, ["get", "b"], h);
}

function sacarSector(mapa: maplibre.Map, sector: string) {
  for (const id of ["arboles", "techos", "paredes"]) {
    if (mapa.getLayer(`${id}:${sector}`)) mapa.removeLayer(`${id}:${sector}`);
  }
  for (const id of ["arboles", "paredes"]) {
    if (mapa.getSource(`${id}:${sector}`)) mapa.removeSource(`${id}:${sector}`);
  }
}

/** Trae las casas de lo que se está mirando y suelta lo que quedó lejos. */
function cargarPorSectores(mapa: maplibre.Map, indice: Indice, arbolesDe: (s: string) => Feature[]) {
  const existentes = new Set(indice.sectores);
  const puestos = new Set<string>();
  const enCamino = new Set<string>();
  let quiero = new Set<string>();

  async function traer(sector: string) {
    enCamino.add(sector);
    try {
      const datos = await leer<Compacto[]>(`maqueta/edificios/${sector}.json`);
      if (datos && quiero.has(sector)) {
        agregarSector(mapa, sector, abrirSector(sector, datos) as Feature[], arbolesDe(sector));
        puestos.add(sector);
      }
    } catch (error) {
      console.warn(`No se pudo cargar el sector ${sector}`, error);
    } finally {
      enCamino.delete(sector);
    }
  }

  function actualizar() {
    if (mapa.getZoom() < ZOOM_DE_CASAS) return;
    const b = mapa.getBounds();
    const c = mapa.getCenter();
    const visibles = sectoresEn(
      [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
      [c.lng, c.lat],
      existentes,
    );
    quiero = new Set(visibles.slice(0, SECTORES_A_LA_VEZ));
    for (const s of quiero) if (!puestos.has(s) && !enCamino.has(s)) void traer(s);
    // Los que salieron de la vista se guardan mientras haya lugar.
    for (const s of puestos) {
      if (puestos.size <= SECTORES_A_LA_VEZ) break;
      if (quiero.has(s)) continue;
      sacarSector(mapa, s);
      puestos.delete(s);
    }
  }
  mapa.on("moveend", actualizar);
  actualizar();
  /** Si ya están puestas todas las casas de la vista. */
  return () => [...quiero].every((s) => puestos.has(s));
}

function leyenda(): HTMLElement {
  const caja = document.createElement("details");
  caja.className = "leyenda";
  const titulo = document.createElement("summary");
  titulo.textContent = "Leyenda";
  const lista = document.createElement("ul");
  for (const [clave, texto] of [
    ["tierra", "Calle de tierra"],
    ["firme", "Pavimentada"],
    ["sinDato", "OpenStreetMap no lo informa"],
  ] as const) {
    const muestra = document.createElement("span");
    muestra.className = "muestra";
    muestra.style.background = COLOR_DE_CALLE[clave];
    const item = document.createElement("li");
    item.append(muestra, texto);
    lista.append(item);
  }
  const propia = document.createElement("span");
  propia.className = "muestra";
  propia.style.background = COLOR_DE_CUADRA.lista;
  const asfaltada = document.createElement("li");
  asfaltada.append(propia, "Asfaltada en tu gestión");
  lista.append(asfaltada);
  const nota = document.createElement("p");
  nota.textContent =
    "Contornos y calles reales. Árboles, colores y casi todas las alturas son ficticios.";
  caja.append(titulo, lista, nota);
  return caja;
}

/** Distancia en píxeles de un punto a un segmento. */
function aSegmento(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export const crearVista3D: CrearVista = async (contenedor, capas, alTocar, alFallar) => {
  const [indice, entorno, agua] = await Promise.all([
    leer<Indice>("maqueta/indice.json"),
    leer<Entorno>("maqueta/entorno.json"),
    cargarGeo("agua"),
  ]);
  const conDatos = (features: Feature[], properties: Record<string, unknown>): Feature[] =>
    features.map((f) => ({ ...f, properties }));

  const nombres = unirPorNombre(entorno.calles.filter((c) => c.properties.k === "calle"));
  const verdes = [
    ...entorno.verdes,
    ...conDatos(
      capas.plazas.features.filter((f) => f.geometry.type !== "Point"),
      { k: "parque" },
    ),
  ];
  // Los cuencos juntan agua solo cuando llueve: no se pintan como una laguna.
  const aguas = agua.features.map((f) => ({
    ...f,
    properties: /^cuenco/i.test(f.properties?.nombre ?? "") ? { cuenco: true } : {},
  }));

  // Las canchas van sin árboles. Un verde repetido entre fuentes se planta una sola vez.
  const vistos = new Set<string>();
  const verdesPorSector = new Map<string, Poligono[]>();
  for (const poligono of poligonosDe(verdes.filter((f) => f.properties?.k !== "cancha"))) {
    const [x, y] = poligono[0][0];
    const clave = `${poligono[0].slice(0, 3)}`;
    if (vistos.has(clave) || x < OESTE || x > ESTE || y < SUR || y > NORTE) continue;
    vistos.add(clave);
    const sector = sectorDe(x, y);
    if (!verdesPorSector.has(sector)) verdesPorSector.set(sector, []);
    verdesPorSector.get(sector)!.push(poligono);
  }
  const aguaParaArboles = poligonosDe(agua.features);
  const arbolesDe = (sector: string) => {
    // De menor a mayor: un monte grande no deja sin árboles a las plazas.
    const propios = (verdesPorSector.get(sector) ?? []).sort(
      (a, b) => superficie(a[0]) - superficie(b[0]),
    );
    return plantar(propios, aguaParaArboles, 160, 450).piezas as Feature[];
  };

  const fuente = (data: FeatureCollection) => ({ type: "geojson" as const, data });
  // Sin WebGL, esto falla y queda el mapa simple.
  const mapa = new maplibre.Map({
    container: contenedor,
    style: {
      version: 8,
      light: { anchor: "map", position: [1.3, 210, 35], intensity: 0.35, color: "#fff6e5" },
      sources: {
        verdes: fuente(coleccion(verdes)),
        agua: fuente(coleccion(aguas)),
        calles: fuente(coleccion(entorno.calles)),
        barrios: fuente(capas.barrios),
        zonas: fuente(capas.zonas),
        plazas: fuente(capas.plazas),
        cuadras: fuente(coleccion([])),
        vias: fuente(
          coleccion(
            capas.zonas.features.filter((f) => f.properties?.nombre === "Vías del ferrocarril"),
          ),
        ),
        nombres: fuente(
          coleccion(
            nombres.map(({ nombre, linea }) => ({
              type: "Feature",
              properties: { n: nombre },
              geometry: { type: "LineString", coordinates: linea },
            })),
          ),
        ),
      },
      layers: capasDelPiso(),
    },
    center: INICIO.centro,
    zoom: INICIO.zoom,
    bearing: INICIO.giro,
    pitch: 50,
    maxPitch: 65,
    minZoom: 11.5,
    maxZoom: 19,
    maxBounds: [
      [OESTE - 0.04, SUR - 0.04],
      [ESTE + 0.04, NORTE + 0.04],
    ],
    attributionControl: {
      compact: false,
      customAttribution:
        '© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a>, ' +
        '<a href="https://overturemaps.org">Overture Maps Foundation</a>',
    },
  });
  mapa.addControl(new maplibre.NavigationControl({ visualizePitch: true }), "top-right");

  try {
    await new Promise<void>((listo, fallo) => {
      const plazo = setTimeout(() => fallo(new Error("El mapa 3D no terminó de abrir")), 30_000);
      mapa.once("load", () => {
        clearTimeout(plazo);
        listo();
      });
    });
  } catch (error) {
    mapa.remove();
    throw error;
  }
  mapa.getCanvas().addEventListener("webglcontextlost", alFallar);

  for (const [nombre, lugar] of CARTELES) {
    const cartel = document.createElement("div");
    cartel.className = "cartel";
    cartel.textContent = nombre;
    new maplibre.Marker({ element: cartel }).setLngLat(lugar).addTo(mapa);
  }
  contenedor.append(leyenda());
  cargarPorSectores(mapa, indice, arbolesDe);

  mapa.on("click", (e) => {
    const { x, y } = e.point;
    const bajo = (layers: string[]) =>
      mapa.queryRenderedFeatures([[x - 4, y - 4], [x + 4, y + 4]], { layers })[0]?.properties;
    const plaza = bajo(["plazas-toque", "plazas-punto"]);
    // La cuadra más cercana al dedo, no la primera que entre en el margen.
    const cercanas = mapa.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: ["cuadras"] });
    const distancia = (f: (typeof cercanas)[number]) => {
      const g = f.geometry as { type: string; coordinates: any };
      const lineas: Punto[][] = g.type === "MultiLineString" ? g.coordinates : [g.coordinates];
      return Math.min(
        ...lineas.flatMap((l) => l.slice(1).map((p, i) => aSegmento(e.point, mapa.project(l[i]), mapa.project(p)))),
      );
    };
    const cuadra = cercanas.map((f) => [distancia(f), f.properties.id] as const).sort((a, b) => a[0] - b[0])[0]?.[1];
    alTocar({
      cuadra,
      punto: [e.lngLat.lng, e.lngLat.lat],
      plaza: plaza && (plaza.nombre || PLAZA_SIN_NOMBRE),
      zona: bajo(["zonas-toque"])?.nombre,
    });
  });

  const pines = new Map<string, { pin: maplibre.Marker; firma: string; tocar: () => void }>();
  const limites = (puntos: Punto[]) =>
    puntos.reduce((caja, p) => caja.extend(p), new maplibre.LngLatBounds(puntos[0], puntos[0]));

  const cartelDelBarrio = crearRotulo();
  const rotulo = new maplibre.Marker({ element: cartelDelBarrio, anchor: "bottom", offset: [0, -8] });

  let libre = { top: 0, right: 0, bottom: 0, left: 0 };

  const vista: Vista = {
    margenes({ arriba, derecha, abajo, izquierda }) {
      libre = { top: arriba, right: derecha, bottom: abajo, left: izquierda };
    },
    centrar() {
      mapa.setPadding(libre);
    },
    resaltar(barrio, zona) {
      const es = (nombre = ""): ExpressionSpecification => ["==", ["get", "nombre"], nombre];
      mapa.setFilter("barrio-elegido", es(barrio));
      mapa.setFilter("barrio-elegido-borde", es(barrio));
      mapa.setFilter("zona-elegida", es(zona));
    },
    rotular(nombre, punto) {
      if (!nombre || !punto) return void rotulo.remove();
      cartelDelBarrio.firstElementChild!.textContent = nombre;
      rotulo.setLngLat(punto).addTo(mapa);
      const hasta = mapa.getContainer().clientWidth - libre.right;
      const dx = corrimiento(mapa.project(punto).x, cartelDelBarrio.offsetWidth, libre.left, hasta);
      rotulo.setOffset([dx, -8]);
    },
    pintarCuadras(datos) {
      (mapa.getSource("cuadras") as maplibre.GeoJSONSource).setData(datos);
    },
    acercarA(puntos, zoomMaximo, margen) {
      // Sin giro ni inclinación explícitos, MapLibre vuelve a mirar desde arriba.
      const vista = { bearing: mapa.getBearing(), pitch: mapa.getPitch() };
      mapa.setPadding(libre);
      const camara = mapa.cameraForBounds(limites(puntos), {
        ...vista,
        maxZoom: zoomMaximo,
        padding: margen,
      });
      if (!camara) return;
      mapa.jumpTo({ ...camara, ...vista });
      // El encuadre se calcula como visto desde arriba: inclinado, se aleja hasta que entren todos.
      const tapado = mapa.getPadding();
      const { clientWidth: ancho, clientHeight: alto } = mapa.getContainer();
      const entran = () =>
        puntos.every((p) => {
          const { x, y } = mapa.project(p);
          return (
            x >= (tapado.left ?? 0) + margen / 2 &&
            x <= ancho - (tapado.right ?? 0) - margen / 2 &&
            y >= (tapado.top ?? 0) + margen / 2 &&
            y <= alto - (tapado.bottom ?? 0) - margen / 2
          );
        });
      for (let i = 0; i < 12 && !entran() && mapa.getZoom() > mapa.getMinZoom(); i++) {
        mapa.jumpTo({ zoom: mapa.getZoom() - 0.25 });
      }
    },
    zoom: () => mapa.getZoom(),
    irA(punto) {
      mapa.easeTo({ center: punto, zoom: Math.max(mapa.getZoom(), 16), padding: libre });
    },
    poner(m, punto, elegido, tocar) {
      const firma = `${m.clase}|${m.texto}|${elegido}`;
      let puesto = pines.get(m.clave);
      if (!puesto) {
        const elemento = document.createElement("div");
        elemento.className = "pin";
        const pin = new maplibre.Marker({ element: elemento }).setLngLat(punto).addTo(mapa);
        const nuevo = { pin, firma: "", tocar };
        // Si el toque llega al mapa, se toma además como un toque en el barrio.
        elemento.addEventListener("click", (e) => {
          e.stopPropagation();
          nuevo.tocar();
        });
        puesto = nuevo;
        pines.set(m.clave, puesto);
      }
      puesto.tocar = tocar;
      const elemento = puesto.pin.getElement();
      if (puesto.firma !== firma) {
        vestirMarcador(elemento, m, elegido);
        puesto.firma = firma;
      }
      elemento.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        tocar();
      };
      elemento.style.zIndex = String(elegido ? 10 : m.orden);
    },
    quitar(clave) {
      pines.get(clave)?.pin.remove();
      pines.delete(clave);
    },
    destruir() {
      mapa.remove();
    },
  };
  return vista;
};
