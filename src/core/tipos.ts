import obrasJson from "../data/obras.json";
import partidosJson from "../data/partidos.json";
import reclamosJson from "../data/reclamos.json";

export interface Opcion {
  id: string;
  texto: string;
  costo: number;
  aprobacion: number;
  meses: number;
  /** Solo en los parches: el reclamo vuelve a los tantos meses. */
  vuelveEn?: number;
  /** Depende de otro: puede fallar y el reclamo se reabre. */
  gestion?: boolean;
}
export interface PlantillaReclamo {
  id: string;
  /** Número del tema en PROBLEMAS-2026.md. */
  ref: number;
  tipo: string;
  icono: string;
  titulo: string;
  descripcion: string;
  /** Barrios del mapa, o zonas sin ubicación. Cada uno da una tarjeta. */
  lugares: string[];
  /** No se puede rechazar ni patear. */
  sinSalidas?: boolean;
  responsable: string;
  base: "hecho" | "reclamo" | "plan" | "trabajo" | "opinion";
  anio: number;
  /** No lo resuelve el municipio solo. */
  ajeno?: boolean;
  /** Por qué no depende solo del municipio, y de dónde sale. */
  porque?: string;
  fuente?: string;
  /** Sale en los primeros meses. */
  heredado?: boolean;
  /** No entra en la agenda: llega con los temporales. */
  porTemporal?: boolean;
  /** Derivarlo regalaría lo que hay que gestionar. */
  noDerivable?: boolean;
  /** No entra en la agenda: se repite cada tanto mientras falte la obra. */
  porCalendario?: { desde: number; cada: number };
  opciones: Opcion[];
}
/** Una tarjeta que todavía no salió. Las heredadas tienen mes fijo. */
export interface EnAgenda {
  plantillaId: string;
  barrio: string;
  mes?: number;
}
export interface Obra {
  id: string;
  icono: string;
  nombre: string;
  costoTotal: number;
  cuotas: number;
  aprobacion: number;
  /** Ya no se ofrece: queda para las partidas que la tienen en marcha. */
  retirada?: boolean;
  /** La aprueba el Concejo. */
  grande: boolean;
  /** Es de toda la ciudad y no lleva barrio, aunque no sea grande. */
  ciudad?: boolean;
  /** Sale más barata con fondos provinciales. */
  cofinanciada?: boolean;
  /** Zona del mapa donde va su marcador. */
  zona?: string;
  /** No se empieza sin el convenio por el suelo de las vías. */
  requiereVias?: boolean;
  /** Tipos de reclamo que se lleva al terminar. */
  resuelve: string[];
  /** Reclamos puntuales que se lleva al terminar. */
  plantillas?: string[];
  /** Tramos intermedios que ya rinden antes de terminarla. */
  etapas?: { cuota: number; aprobacion: number; plantillas: string[] }[];
}
export type PartidoId = "lla" | "ucr" | "pro" | "co" | "pj";

export interface Concejal {
  id: string;
  nombre: string;
  partido: PartidoId;
  interes: string;
  /** Matiz personal sobre la lealtad de su partido. */
  ajuste: number;
}

/** Lo que deja la elección: el Concejo, quién lo preside y las lealtades de arranque. */
export interface Gobierno {
  concejo: Concejal[];
  preside: string;
  /** Concejales de otros partidos que entraron en tu alianza. */
  aliados: string[];
  lealtades: Record<string, number>;
}

export const plantillas = reclamosJson as PlantillaReclamo[];
export const obras = obrasJson as Obra[];
export const partidos = partidosJson as { id: PartidoId; nombre: string }[];

export const GRAVEDADES = ["nuevo", "grave", "protesta"] as const;
export type Gravedad = (typeof GRAVEDADES)[number];

export interface Reclamo {
  id: number;
  plantillaId: string;
  barrio: string;
  gravedad: Gravedad;
  /** Presente cuando ya se decidió el arreglo y todavía no terminó. */
  arreglo?: {
    mesesRestantes: number;
    aprobacion: number;
    gestion?: boolean;
    opcion?: string;
    /** Espera que la tasa baje por presupuesto: mes en que vence la espera. */
    vence?: number;
  };
  /** Vuelve de la mesa de trabajo con un valor pedido. */
  pedido?: boolean;
  /** Meses que todavía dura la ayuda dada mientras se reclama a la Provincia. */
  ayuda?: number;
  /** La obra anterior falló: rehacerla cuesta la mitad. */
  malaObra?: boolean;
  /** Ya se pasó a la Provincia: no se puede otra vez. */
  derivado?: boolean;
  /** Ya se pateó: no se puede otra vez, y arreglarlo sale más caro. */
  pateado?: boolean;
  /** Ya lo habían parchado y volvió. */
  volvio?: boolean;
}

/** Una solución de fondo terminada. */
export interface Mejora {
  plantillaId: string;
  barrio: string;
  opcion: string;
  mes: number;
  /** Ya pasó su primer temporal. */
  probada?: boolean;
}

/** Un parche que todavía aguanta: el reclamo vuelve en `vuelveMes`. */
export interface Pendiente {
  pedido?: boolean;
  plantillaId: string;
  barrio: string;
  gravedad: Gravedad;
  vuelveMes: number;
  pateado?: boolean;
  derivado?: boolean;
  malaObra?: boolean;
}

export interface ObraEnMarcha {
  obraId: string;
  /** Las obras grandes son de toda la ciudad y no tienen barrio. */
  barrio?: string;
  cuota: number;
  cuotasPagadas: number;
  terminada: boolean;
}

export type Ordenanza =
  /** Presupuesto y tarifaria del año siguiente, con o sin suba de tasas. */
  | { tipo: "presupuesto"; suba: boolean }
  | { tipo: "prestamo" }
  | { tipo: "obra"; obraId: string }
  /** Gastronomía y servicios en la Laguna y el Parque Lineal. */
  | { tipo: "concesion" }
  /** Simplificar habilitaciones y trámites. */
  | { tipo: "tramites" }
  /** Dar en concesión un servicio del EMSU. */
  | { tipo: "concesionServicio"; servicio: string }
  /** Unificar Desarrollo Social y Cultura: quedan cuatro secretarías. */
  | { tipo: "secretarias" };

/** Lo que cambió en la estructura y la planta. */
export interface Municipio {
  removidos: string[];
  /** Cargos que ya sumaron aprobación al vaciarse. */
  premiados: string[];
  /** Dirección que se fusionó, y en cuál. */
  fusiones: Record<string, string>;
  /** Mes en que se cerró cada dirección. */
  cierres: Record<string, number>;
  /** Mes en que se aprobó cada concesión. */
  concesiones: Record<string, number>;
  temporarios?: number;
  congelado?: number;
  retiros?: number;
  secretarias?: number;
  conflicto: number;
  /** Meses de paro que quedan. */
  paro: number;
}

/** Lo que se quiere que rija: niveles por área y pasos de rebaja por tasa. */
export interface Proyecto {
  areas: Record<string, number>;
  tasas: Record<string, number>;
}

export interface Compromiso {
  concejalId: string;
  obraId: string;
  /** Clave de la ordenanza por la que se prometió el voto. */
  ordenanza: string;
  venceMes: number;
  votado: boolean;
  /** La obra prometida ya está en marcha. */
  cumplido: boolean;
}

export interface Voto {
  concejalId: string;
  aFavor: boolean;
}

export type TipoDeSuceso =
  | "protesta"
  | "empeoro"
  | "arreglo"
  | "inauguracion"
  | "promesaRota"
  | "aprobada"
  | "rechazada"
  | "vuelta"
  | "prorroga"
  | "seFue"
  | "gestionFallida"
  | "temporal"
  | "rechazo"
  | "recorte"
  | "economia"
  | "paro";

export interface Suceso {
  tipo: TipoDeSuceso;
  texto: string;
  /** Lo que se nombra en un titular: un barrio, una obra, una ordenanza. */
  detalle: string;
}

export interface Resumen {
  mes: number;
  ingresos: number;
  gastos: number;
  cuotas: number;
  cambioDeAprobacion: number;
  caja: number;
  aprobacion: number;
  sucesos: Suceso[];
}

export type Fin =
  | { motivo: "caja" }
  | { motivo: "aprobacion" }
  | { motivo: "mandato"; puntaje: number; reeleccion?: import("./reeleccion").Reeleccion };

/** Historia de "Tu electorado". */
export interface Electorado {
  valor: number;
  superavit: number;
  deficit: number;
  conDeuda: number;
  /** Mes de la última reforma, y lo hecho hasta entonces. */
  reforma: number;
  marca: number[];
}

/** Una cuadra pedida (se asfalta al cerrar el mes) o ya asfaltada. */
export interface CuadraPedida {
  id: string;
  barrio: string;
  lista: boolean;
}

export interface Estado {
  azar: number;
  concejo: Concejal[];
  /** Id de quien preside el Concejo: desempata con doble voto. */
  preside: string;
  /** Aliados que siguen con vos, y los que se pasaron a la oposición. */
  aliados: string[];
  pasados: string[];
  barrios: string[];
  mes: number;
  caja: number;
  aprobacion: number;
  mesesEnRojo: number;
  subasDeTasas: number;
  /** El del año que viene, ya votado y todavía sin regir. */
  presupuestoAprobado?: { suba: boolean; proyecto?: Proyecto };
  /** Cambios que se llevan al próximo presupuesto. */
  proyecto?: Proyecto;
  /** Cuánto se movió cada área respecto de 2027: -0.2 a 0.1. Sin dato, 0. */
  areas?: Record<string, number>;
  /** Tasas movidas: cuántos pasos (negativo si se subió) y desde qué mes. */
  rebajas?: Record<string, { pasos: number; desde: number }>;
  /** Meses desde los que rigieron cambios de tasas: muchos seguidos bajan la confianza. */
  cambiosDeTasas?: number[];
  municipio?: Municipio;
  /** Sin definir hasta cerrar el primer mes, y en partidas viejas. */
  electorado?: Electorado;
  /** Mes en que se aprobó la simplificación de trámites. */
  tramites?: number;
  /** Mes en que se sostuvo la tasa de las estaciones. */
  estacionesSostenidas?: number;
  /** El módulo tributario quedó congelado en este mes. */
  mtmDesde?: number;
  /** Desgaste acumulado por área; al llenarse, pasa algo. */
  desgaste?: Record<string, number>;
  /** Este año rige el presupuesto anterior porque no se aprobó uno nuevo. */
  prorrogado: boolean;
  cuotasDePrestamo: number;
  /** Fija desde que se pide el préstamo. */
  cuotaDePrestamo: number;
  reclamos: Reclamo[];
  /** Lo que falta salir, ya en orden sorteado. */
  agenda: EnAgenda[];
  mantenimiento: boolean;
  /** Meses seguidos pagados. */
  mesesDeMantenimiento: number;
  fondosProvinciales: boolean;
  /** Sin definir en partidas anteriores a las zonas: ahí no traba ninguna obra. */
  convenioVias?: boolean;
  /** Mes en que empieza a entrar el canon. */
  concesion?: { desdeMes: number };
  proximoReclamo: number;
  reclamosResueltos: number;
  pendientes: Pendiente[];
  /** Sin definir en partidas anteriores. */
  mejoras?: Mejora[];
  /** Barrios que ya pidieron por sus calles de tierra. */
  pedidosDeTierra?: string[];
  ultimoPedidoDeTierra?: number;
  /** Reclamos que volvieron: no cuentan como problemas nuevos. */
  vueltas: number;
  obras: ObraEnMarcha[];
  /** Sin definir en partidas anteriores al asfalto por cuadra. */
  cuadras?: CuadraPedida[];
  lealtades: Record<string, number>;
  compromisos: Compromiso[];
  votadasEsteMes: string[];
  /** Lo que ya pasó este mes y va a salir en el próximo diario. */
  novedades: Suceso[];
  resumen?: Resumen;
  fin?: Fin;
}

export type Resultado = { ok: true; estado: Estado } | { ok: false; motivo: string };
