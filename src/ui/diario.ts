/** La tapa del diario ficticio. */
import { armarDiario } from "../core/diario";
import type { Fin, Resumen } from "../core/tipos";
import { crear, plata } from "./dom";

export function tapa(resumen: Resumen, fin?: Fin) {
  const { nombre, mes, titular, notas } = armarDiario(resumen, fin);
  const hoja = crear("article", "", "diario");
  hoja.append(
    crear("p", nombre, "cabecera"),
    crear("p", `Edición del mes ${mes} · Diario ficticio`, "fecha"),
    crear("h2", titular),
  );
  if (notas.length > 0) {
    const lista = crear("ul");
    lista.append(...notas.map((n) => crear("li", n)));
    hoja.append(lista);
  }
  const { ingresos, gastos, cuotas, cambioDeAprobacion, aprobacion, caja } = resumen;
  const signo = cambioDeAprobacion > 0 ? "+" : "";
  hoja.append(
    crear("h3", "Las cuentas"),
    crear("p", `Entró ${plata(ingresos)} y salió ${plata(gastos + cuotas)}. Caja: ${plata(caja)}.`),
    crear("p", `Aprobación: ${aprobacion}% (${signo}${cambioDeAprobacion}).`),
  );
  return hoja;
}
