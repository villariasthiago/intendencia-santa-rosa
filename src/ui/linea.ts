/** La línea de los 48 meses y qué reclamo sigue. Sin DOM. */
import { config } from "../core/config";
import { hayTemporada } from "../core/eventos";
import { buscarObra } from "../core/obras";
import { plantillaDe } from "../core/reclamos";
import type { Estado, Reclamo } from "../core/tipos";

export interface MesDeLinea {
  mes: number;
  hoy: boolean;
  pasado: boolean;
  temporal: boolean;
  presupuesto: boolean;
  /** Obras en marcha que terminan al cerrar este mes. */
  obras: string[];
  eleccion: boolean;
}

export function lineaDeMeses(estado: Estado): MesDeLinea[] {
  const { mesesDeMandato, presupuesto } = config;
  const finales = estado.obras
    .filter((o) => !o.terminada)
    .map((o) => {
      const obra = buscarObra(o.obraId)!;
      return { nombre: obra.nombre, mes: estado.mes + obra.cuotas - o.cuotasPagadas - 1 };
    });
  return Array.from({ length: mesesDeMandato }, (_, i) => {
    const mes = i + 1;
    return {
      mes,
      hoy: mes === estado.mes,
      pasado: mes < estado.mes,
      temporal: hayTemporada(mes),
      // El último año no se presenta: ese presupuesto es del mandato que sigue.
      presupuesto: (i % 12) + 1 >= presupuesto.mesDePresentacion && mes <= mesesDeMandato - 12,
      obras: finales.filter((f) => f.mes === mes).map((f) => f.nombre),
      eleccion: mes === mesesDeMandato,
    };
  });
}

export const sinDecidir = (reclamos: Reclamo[]) => reclamos.filter((r) => !r.arreglo);

/** Los ya resueltos que todavía no terminaron: van en Obras, "En marcha". */
export const enMarcha = (reclamos: Reclamo[]) => reclamos.filter((r) => !!r.arreglo);

/** Por qué volvió un reclamo que ya se había resuelto. Sin motivo, es uno nuevo. */
export function motivoDeVuelta(e: Estado, r: Reclamo): string | undefined {
  if (r.arreglo) return undefined;
  if (r.volvio) return `Volvió: ${r.pateado ? "lo habías pateado." : "el parche no aguantó."}`;
  if (r.derivado) return "Volvió: la Provincia no lo resolvió.";
  const p = plantillaDe(r);
  const fallo = `No prosperó la gestión: ${p.titulo} (${r.barrio}).`;
  return e.resumen?.sucesos.some((s) => s.tipo === "gestionFallida" && s.texto === fallo)
    ? "Volvió: no prosperó la gestión."
    : undefined;
}

/** El reclamo sin decidir que sigue al recién decidido, dando la vuelta si hace falta. */
export function siguienteSinDecidir(
  antes: Reclamo[],
  despues: Reclamo[],
  decidido: number,
): number | undefined {
  const desde = antes.findIndex((r) => r.id === decidido);
  const orden = [...antes.slice(desde + 1), ...antes.slice(0, Math.max(0, desde))].map((r) => r.id);
  const quedan = new Set(sinDecidir(despues).map((r) => r.id));
  return orden.find((id) => quedan.has(id)) ?? [...quedan].find((id) => id !== decidido);
}
