import datos from "../data/diario.json";
import type { Fin, Resumen, TipoDeSuceso } from "./tipos";

type Categoria = keyof typeof datos.titulares;

export interface Edicion {
  nombre: string;
  mes: number;
  titular: string;
  notas: string[];
}

/** Caída o suba de aprobación que ya es noticia. */
const CAMBIO_NOTABLE = { caida: -8, suba: 4 };

function elegirTema(resumen: Resumen, fin?: Fin): { categoria: Categoria; detalle: string } {
  if (fin) {
    const categoria = (
      { caja: "finCaja", aprobacion: "finAprobacion", mandato: "finMandato" } as const
    )[fin.motivo];
    return { categoria, detalle: "" };
  }
  const buscar = (tipo: TipoDeSuceso & Categoria) => {
    const suceso = resumen.sucesos.find((s) => s.tipo === tipo);
    return suceso && { categoria: tipo, detalle: suceso.detalle };
  };
  const general = (categoria: Categoria) => ({ categoria, detalle: "" });
  return (
    buscar("protesta") ??
    (resumen.sucesos.some((s) => s.tipo === "temporal" && s.detalle) ? buscar("temporal") : undefined) ??
    buscar("promesaRota") ??
    buscar("seFue") ??
    buscar("gestionFallida") ??
    buscar("aprobada") ??
    buscar("rechazada") ??
    buscar("prorroga") ??
    buscar("paro") ??
    buscar("rechazo") ??
    buscar("inauguracion") ??
    buscar("recorte") ??
    (resumen.caja < 0 ? general("cajaEnRojo") : undefined) ??
    (resumen.cambioDeAprobacion <= CAMBIO_NOTABLE.caida ? general("caida") : undefined) ??
    (resumen.cambioDeAprobacion >= CAMBIO_NOTABLE.suba ? general("suba") : undefined) ??
    buscar("vuelta") ??
    general("calma")
  );
}

export function armarDiario(resumen: Resumen, fin?: Fin): Edicion {
  const { categoria, detalle } = elegirTema(resumen, fin);
  const opciones = datos.titulares[categoria];
  return {
    nombre: datos.nombre,
    mes: resumen.mes,
    titular: opciones[resumen.mes % opciones.length].replace("{detalle}", detalle),
    notas: resumen.sucesos.map((s) => s.texto),
  };
}
