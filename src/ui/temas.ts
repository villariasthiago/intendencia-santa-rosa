/** Color, nombre corto e ícono de cada tema de reclamo. El color de un tema se define solo acá. */
export interface Tema {
  color: string;
  corto: string;
  /** Clave del dibujo en iconos.ts. */
  dibujo: string;
}

const CALLE = "#96490f";
const AGUA = "#1b667c";
const VERDE = "#40741f";

export const TEMAS: Record<string, Tema> = {
  "calles de tierra": { color: CALLE, corto: "Calle", dibujo: "calle" },
  baches: { color: CALLE, corto: "Baches", dibujo: "calle" },
  agua: { color: AGUA, corto: "Agua", dibujo: "agua" },
  cloacas: { color: AGUA, corto: "Cloacas", dibujo: "cloaca" },
  anegamientos: { color: AGUA, corto: "Anegados", dibujo: "lluvia" },
  plazas: { color: VERDE, corto: "Plazas", dibujo: "arbol" },
  urbanismo: { color: VERDE, corto: "Vías y obras", dibujo: "via" },
  basura: { color: "#5c5c5c", corto: "Basura", dibujo: "basura" },
  transporte: { color: "#2d4f9e", corto: "Colectivo", dibujo: "colectivo" },
  luminarias: { color: "#7d5d00", corto: "Luz", dibujo: "luz" },
  tránsito: { color: "#4d4d18", corto: "Tránsito", dibujo: "semaforo" },
  servicios: { color: "#41545c", corto: "Servicios", dibujo: "llave" },
  seguridad: { color: "#233a52", corto: "Seguridad", dibujo: "escudo" },
  ruidos: { color: "#5a3d2b", corto: "Ruidos", dibujo: "sonido" },
  incendios: { color: "#8f2d14", corto: "Incendios", dibujo: "fuego" },
  tasas: { color: "#2f5a4f", corto: "Tasas", dibujo: "plata" },
};

export const temaDe = (tipo: string): Tema =>
  TEMAS[tipo] ?? { color: "#12383f", corto: tipo, dibujo: "reclamos" };
