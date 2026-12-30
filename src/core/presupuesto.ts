/** Presupuesto y ordenanza tarifaria anuales (Ley 1597, art. 37). */
import { config } from "./config";
import type { Estado, Suceso } from "./tipos";

const mesDelAnio = (mes: number) => ((mes - 1) % 12) + 1;

/** En el último año no se presenta: ese presupuesto es del mandato que sigue. */
export function tocaPresupuesto({ mes, presupuestoAprobado }: Estado): boolean {
  return (
    !presupuestoAprobado &&
    mesDelAnio(mes) >= config.presupuesto.mesDePresentacion &&
    mes <= config.mesesDeMandato - 12
  );
}

/** Al cerrar diciembre entra a regir lo aprobado o se prorroga lo vigente. */
export function cambiarDeAnio(estado: Estado) {
  const { mes, presupuestoAprobado, subasDeTasas } = estado;
  const sigue = {
    subasDeTasas,
    presupuestoAprobado,
    prorrogado: estado.prorrogado,
    sucesos: [] as Suceso[],
  };
  if (mesDelAnio(mes) !== 12 || mes >= config.mesesDeMandato) return sigue;
  if (presupuestoAprobado) {
    const subas = subasDeTasas + (presupuestoAprobado.suba ? 1 : 0);
    return { ...sigue, subasDeTasas: subas, presupuestoAprobado: undefined, prorrogado: false };
  }
  const texto = "No se aprobó el presupuesto: se prorroga el anterior, con las tasas congeladas.";
  const suceso: Suceso = { tipo: "prorroga", texto, detalle: "" };
  return { ...sigue, prorrogado: true, sucesos: [suceso] };
}
