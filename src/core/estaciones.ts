/** El reclamo de las estaciones de servicio: se resuelve moviendo su tasa. Sin DOM. */
import { pasosDe, pasosPara, proyectoVigente, tasas } from "./areas";
import { config } from "./config";
import type { Estado, Reclamo, Suceso } from "./tipos";

const TASA = "combustibles";
const tasa = tasas.find((t) => t.id === TASA)!;

/** Deja el valor pedido en el proyecto y el reclamo esperando que se apruebe. */
export function prometerBaja(estado: Estado, reclamo: Reclamo, opcion: string): Estado {
  const proyecto = proyectoVigente(estado);
  proyecto.tasas[TASA] = Math.max(proyecto.tasas[TASA], pasosPara(tasa, config.estaciones.pedido / tasa.real));
  // Si el presupuesto del año que viene ya se aprobó, recién entra en el otro.
  const enero = (Math.floor((estado.mes - 1) / 12) + 1) * 12 + 1;
  const vence = enero + (estado.presupuestoAprobado ? 12 : 0);
  const arreglo = { mesesRestantes: 0, aprobacion: config.estaciones.aprobacion, opcion, vence };
  return {
    ...estado,
    proyecto,
    reclamos: estado.reclamos.map((r) => (r === reclamo ? { ...r, arreglo } : r)),
  };
}

/** No se gasta ni se mueve nada: no vuelve por un año y tu electorado lo nota. */
export function sostenerTasa(estado: Estado, reclamo: Reclamo): Estado {
  const { plantillaId, barrio } = reclamo;
  const vuelveMes = estado.mes + config.estaciones.mesesSinVolver;
  return {
    ...estado,
    estacionesSostenidas: estado.mes,
    reclamos: estado.reclamos.filter((r) => r !== reclamo),
    pendientes: [...estado.pendientes, { plantillaId, barrio, gravedad: "nuevo", vuelveMes }],
  };
}

/** Al cerrar el mes, con las tasas que ya rigen el mes que empieza. */
export function revisarEstaciones(estado: Estado): Estado {
  const suyos = estado.reclamos.filter((r) => r.plantillaId === "estaciones");
  if (suyos.length === 0) return estado;
  const sucesos: Suceso[] = [];
  let { aprobacion, reclamosResueltos } = estado;
  let reclamos = estado.reclamos;
  for (const r of suyos) {
    if (pasosDe(estado, TASA) > 1e-6) {
      aprobacion += r.arreglo?.aprobacion ?? config.estaciones.aprobacion;
      reclamosResueltos++;
      reclamos = reclamos.filter((x) => x !== r);
      sucesos.push({ tipo: "arreglo", texto: "Bajó la tasa a las estaciones de servicio.", detalle: r.barrio });
    } else if (r.arreglo?.vence !== undefined && estado.mes >= r.arreglo.vence) {
      const incumplido = r.arreglo.opcion === "aceptar";
      if (incumplido) aprobacion -= config.estaciones.castigoPorIncumplir;
      const vuelve: Reclamo = { ...r, arreglo: undefined, ...(incumplido && { gravedad: "protesta" as const }) };
      reclamos = reclamos.map((x) => (x === r ? vuelve : x));
      const texto = incumplido
        ? "No cumpliste con las estaciones de servicio."
        : "La tasa a las estaciones no bajó: el reclamo sigue.";
      sucesos.push({ tipo: incumplido ? "protesta" : "empeoro", texto, detalle: r.barrio });
    }
  }
  if (sucesos.length === 0) return estado;
  return {
    ...estado,
    aprobacion: Math.max(0, Math.min(100, aprobacion)),
    reclamos,
    reclamosResueltos,
    resumen: estado.resumen && { ...estado.resumen, sucesos: [...estado.resumen.sucesos, ...sucesos] },
  };
}
