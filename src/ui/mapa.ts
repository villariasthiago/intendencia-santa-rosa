/** El mapa del juego: en 3D y, si no puede abrir, uno simple dibujado con los GeoJSON. */
import type { Punto } from "../core/geo";
import type { CuadraPedida } from "../core/tipos";
import type { CuadraDelMapa } from "./cuadras";
import { crearLugares } from "./lugares";
import type { Marcador } from "./marcadores";
import { cargarGeo, type Capas, type CrearVista, type EstadoDeCuadra, type Margenes, type Toque, type Vista } from "./vista";

export interface Eleccion {
  barrio?: string;
  plaza?: string;
  /** Lugar que no es un barrio: la laguna, el Parque Lineal o las vías. */
  zona?: string;
  /** Lo tocó el jugador en el mapa; no vino de la lista ni de un botón. */
  tocado?: boolean;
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
  /** Aleja hasta que entren todos los barrios y suelta el elegido. */
  verCiudad(): void;
  irAMarcador(clave: string): void;
  /** Dibuja el asfalto pedido y, mientras se elige, las cuadras de tierra que se pueden tocar. */
  mostrarCuadras(pedidas: CuadraPedida[], seleccion?: Seleccion): void;
  cuadrasDe(barrio: string): CuadraDelMapa[];
  /** Avisa cuánto tapan las barras y el panel. No mueve el mapa: se usa en el próximo encuadre. */
  margenes(tapado: Margenes): void;
}

type Tocar = (marcador: Marcador) => void;

export interface Seleccion {
  elegidas: Set<string>;
  tocar(cuadra: CuadraDelMapa): void;
}

interface Cuadra extends CuadraDelMapa {
  linea: Punto[];
}

interface Puesto {
  marcador: Marcador;
  punto: Punto;
  elegido: boolean;
  firma: string;
  tocar: () => void;
}

/** Por debajo de este zoom no se puede tocar una cuadra sin errarle. */
const ZOOM_PARA_ELEGIR = 14.5;

// Cada vista se baja recién cuando se usa.
const VISTAS = {
  "3d": async (): Promise<CrearVista> => (await import("./mapa-3d")).crearVista3D,
  simple: async (): Promise<CrearVista> => (await import("./mapa-simple")).crearVistaSimple,
};
type Modo = keyof typeof VISTAS;

export async function crearMapa(
  contenedor: HTMLElement,
  alElegir: (eleccion: Eleccion) => void,
): Promise<Mapa> {
  const [barrios, zonas, plazas] = await Promise.all(["barrios", "zonas", "plazas"].map(cargarGeo));
  const capas: Capas = { barrios, zonas, plazas };
  const lugares = crearLugares(barrios.features, zonas.features);

  const lienzo = document.createElement("div");
  lienzo.className = "lienzo";
  const botonDeVista = document.createElement("button");
  botonDeVista.type = "button";
  botonDeVista.className = "cambiar-vista";
  botonDeVista.hidden = true;

  let vista: Vista | undefined;
  let modo: Modo = "3d";
  let cambiando = false;
  /** Sube con cada vista que se abre: un aviso de una vista ya cerrada no cuenta. */
  let turno = 0;
  let tapado: Margenes = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
  let centrado = false;
  let barrioElegido: string | undefined;
  let zonaElegida: string | undefined;
  let puntoDelNombre: Punto | undefined;
  const puestos = new Map<string, Puesto>();

  /** El nombre va donde se tocó o, si se eligió de la lista, en el medio del barrio. */
  function marcar(barrio?: string, zona?: string, tocado?: Punto) {
    barrioElegido = barrio;
    zonaElegida = zona;
    puntoDelNombre = barrio ? (tocado ?? lugares.centroDe(barrio)) : undefined;
    vista?.resaltar(barrio, zona);
    rotular();
  }

  /** El marcador elegido ya dice el barrio: ahí no se repite. */
  function rotular() {
    const repetido = [...puestos.values()].some((p) => p.elegido && p.marcador.barrio === barrioElegido);
    if (repetido || !puntoDelNombre) vista?.rotular();
    else vista?.rotular(barrioElegido, puntoDelNombre);
  }

  let cuadras: Map<string, Cuadra> | undefined;
  let pidiendoCuadras = false;
  let pedidas: CuadraPedida[] = [];
  let seleccion: Seleccion | undefined;
  let pintado = "";

  /** Las cuadras se bajan la primera vez que hacen falta. */
  async function cargarCuadras() {
    if (cuadras || pidiendoCuadras) return;
    pidiendoCuadras = true;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}maqueta/cuadras.json`);
      if (!r.ok) throw new Error(String(r.status));
      const datos = (await r.json()) as { cuadras: Cuadra[] };
      cuadras = new Map(datos.cuadras.map((c) => [c.id, c]));
      pintarCuadras();
      // El panel esperaba la lista para ofrecer las del barrio.
      if (seleccion) alElegir({ barrio: barrioElegido, zona: zonaElegida });
    } catch (error) {
      console.warn("No se pudieron cargar las cuadras", error);
    } finally {
      pidiendoCuadras = false;
    }
  }

  function pintarCuadras(forzar = false) {
    if (!cuadras) return;
    const estados = new Map<string, EstadoDeCuadra>();
    if (seleccion) for (const id of cuadras.keys()) estados.set(id, "tierra");
    for (const c of pedidas) estados.set(c.id, c.lista ? "lista" : "obra");
    for (const id of seleccion?.elegidas ?? []) estados.set(id, "elegida");
    const firma = `${!!seleccion}|${[...(seleccion?.elegidas ?? [])]}|${pedidas.map((c) => c.id + c.lista)}`;
    if (firma === pintado && !forzar) return;
    pintado = firma;
    const features = [...estados].flatMap(([id, e]) => {
      const c = cuadras!.get(id);
      if (!c) return [];
      const geometry = { type: "LineString" as const, coordinates: c.linea };
      return [{ type: "Feature" as const, properties: { id, e }, geometry }];
    });
    vista?.pintarCuadras({ type: "FeatureCollection", features });
  }

  function tocar({ punto, plaza, zona: tocada, cuadra }: Toque) {
    const elegida = cuadra ? cuadras?.get(cuadra) : undefined;
    // Eligiendo cuadras con el mapa lejos, el primer toque solo acerca: las calles no se distinguen.
    const lejos = !!seleccion && !!vista && vista.zoom() < ZOOM_PARA_ELEGIR;
    if (lejos) vista!.irA(punto);
    else if (seleccion && elegida) return seleccion.tocar(elegida);
    const barrio = lugares.barrioEn(punto);
    const zona = tocada ?? lugares.zonaEn(punto);
    marcar(barrio, zona, punto);
    alElegir({ barrio, plaza, zona, tocado: true });
  }

  const poner = (p: Puesto) => vista?.poner(p.marcador, p.punto, p.elegido, p.tocar);

  async function abrir(quiero: Modo): Promise<void> {
    cambiando = true;
    const mio = ++turno;
    botonDeVista.disabled = true;
    vista?.destruir();
    vista = undefined;
    const hoja = document.createElement("div");
    hoja.className = "hoja";
    lienzo.replaceChildren(hoja);
    try {
      const crear = await VISTAS[quiero]();
      vista = await crear(hoja, capas, tocar, () => {
        // Al cerrar el 3D también se pierde su WebGL: eso no es una falla.
        if (mio === turno) void abrir("simple");
      });
      modo = quiero;
    } catch (error) {
      if (quiero === "simple") throw error;
      console.warn("No se pudo abrir el mapa 3D: queda el simple.", error);
      return abrir("simple");
    } finally {
      cambiando = false;
    }
    vista.margenes(tapado);
    vista.centrar();
    vista.resaltar(barrioElegido, zonaElegida);
    for (const p of puestos.values()) poner(p);
    rotular();
    pintarCuadras(true);
    botonDeVista.textContent = modo === "3d" ? "Mapa simple" : "Mapa 3D";
    botonDeVista.hidden = false;
    botonDeVista.disabled = false;
  }

  botonDeVista.addEventListener("click", () => {
    if (!cambiando) void abrir(modo === "3d" ? "simple" : "3d");
  });
  const capasDeMapa = document.createElement("button");
  capasDeMapa.type = "button";
  capasDeMapa.className = "capas";
  capasDeMapa.textContent = "Capas";
  capasDeMapa.setAttribute("aria-expanded", "false");
  capasDeMapa.addEventListener("click", () =>
    capasDeMapa.setAttribute("aria-expanded", String(contenedor.classList.toggle("con-capas"))),
  );
  contenedor.replaceChildren(lienzo, capasDeMapa, botonDeVista);
  await abrir("3d");

  return {
    barrios: lugares.barrios,
    zonas: lugares.zonas,
    elegirZona(nombre) {
      const capa = zonas.features.find((f) => f.properties!.nombre === nombre);
      if (!capa) return;
      marcar(undefined, nombre);
      vista?.acercarA(puntosDe((capa.geometry as any).coordinates), 16, 24);
      alElegir({ zona: nombre });
    },
    elegirBarrio(nombre, acercar = true) {
      marcar(nombre);
      const capa = barrios.features.find((f) => f.properties!.nombre === nombre);
      if (capa && acercar) vista?.acercarA(puntosDe((capa.geometry as any).coordinates), 16, 24);
      alElegir({ barrio: capa ? nombre : undefined });
    },
    mostrarMarcadores(lista, elegido, alTocar) {
      const vigentes = new Set<string>();
      for (const m of lista) {
        const antes = puestos.get(m.clave);
        const punto = antes?.punto ?? lugares.puntoDe(m.barrio, m.semilla);
        if (!punto) continue;
        vigentes.add(m.clave);
        const marcado = m.clave === elegido;
        const firma = `${m.clase}|${m.texto}|${marcado}`;
        const tocarEste = () => alTocar(m);
        const puesto = { marcador: m, punto, elegido: marcado, firma, tocar: tocarEste };
        puestos.set(m.clave, puesto);
        poner(puesto);
      }
      for (const clave of puestos.keys()) {
        if (vigentes.has(clave)) continue;
        vista?.quitar(clave);
        puestos.delete(clave);
      }
      rotular();
    },
    verCiudad() {
      marcar(undefined, undefined);
      vista?.acercarA(barrios.features.flatMap((f) => puntosDe((f.geometry as any).coordinates)), 15, 12);
      alElegir({});
    },
    encuadrarMarcadores() {
      if (puestos.size > 0) vista?.acercarA([...puestos.values()].map((p) => p.punto), 15, 28);
    },
    irAMarcador(clave) {
      const puesto = puestos.get(clave);
      if (puesto) vista?.irA(puesto.punto);
    },
    mostrarCuadras(nuevas, nuevaSeleccion) {
      pedidas = nuevas;
      seleccion = nuevaSeleccion;
      if (pedidas.length > 0 || seleccion) void cargarCuadras();
      pintarCuadras();
    },
    cuadrasDe: (barrio) => [...(cuadras?.values() ?? [])].filter((c) => c.barrio === barrio),
    margenes({ arriba, derecha, abajo, izquierda }) {
      // La atribución va justo por encima de lo que tape el borde de abajo.
      contenedor.style.setProperty("--tapa-abajo", `${abajo}px`);
      const { clientWidth: ancho, clientHeight: alto } = contenedor;
      // Con casi todo tapado, encuadrar en la rendija que queda no sirve.
      const nuevo = {
        arriba,
        derecha,
        abajo: Math.min(abajo, Math.max(0, alto - 160)),
        izquierda: Math.min(izquierda, Math.max(0, ancho - 200)),
      };
      if (JSON.stringify(nuevo) === JSON.stringify(tapado)) return;
      tapado = nuevo;
      vista?.margenes(tapado);
      // Solo la primera vez: después, el panel se abre y se cierra por delante del mapa quieto.
      if (!centrado) vista?.centrar();
      centrado = true;
    },
  };
}

/** Todos los puntos de una geometría, sin importar su forma. */
const puntosDe = (coordenadas: any): Punto[] =>
  typeof coordenadas[0] === "number" ? [coordenadas] : coordenadas.flatMap(puntosDe);
