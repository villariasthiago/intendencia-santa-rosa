/** Lo que pasa solo al empezar el mes: temporales y problemas que se repiten. Sin DOM. */
import { config } from "./config";
import { loResuelveLaObra, sortearCon } from "./reclamos";
import { plantillas, type Estado, type Suceso } from "./tipos";

export const hayTemporada = (mes: number) =>
  config.temporales.meses.includes(((mes - 1) % 12) + 1);

const terminada = (estado: Estado, obraId: string) =>
  estado.obras.some((o) => o.obraId === obraId && o.terminada);

/** Cuántos barrios se inundan si cae un temporal ahora. */
export function barriosQueSeInundan(estado: Estado): number {
  if (terminada(estado, "desague")) return 0;
  const protecciones = [
    estado.mesesDeMantenimiento >= config.mantenimiento.mesesParaProteger,
    terminada(estado, "canales"),
  ].filter(Boolean).length;
  return Math.max(0, config.temporales.barriosInundados - protecciones);
}

/** Con drenaje, el barrio no se inunda más; limpiar los desagües lo cuida unos meses. */
export function protegido(estado: Estado, barrio: string): boolean {
  return (estado.mejoras ?? []).some(
    (m) =>
      m.barrio === barrio &&
      (m.opcion.startsWith("drenaje") ||
        (m.opcion === "desagues" && estado.mes - m.mes <= config.mesesQueProtegeLimpiar)),
  );
}

function temporal(estado: Estado): Estado {
  if (!hayTemporada(estado.mes)) return estado;
  const { sortear, semilla } = sortearCon(estado.azar);
  if (sortear(100) >= config.temporales.probabilidad * 100) return { ...estado, azar: semilla() };

  const plantilla = plantillas.find((p) => p.porTemporal)!;
  // Los drenajes sin control se prueban con su primer temporal, y algunos fallan.
  const fallados: string[] = [];
  const mejoras = (estado.mejoras ?? []).flatMap((m) => {
    if (m.opcion !== "drenaje" || m.probada) return [m];
    if (sortear(100) >= config.obrasMalas.probabilidad * 100) return [{ ...m, probada: true }];
    fallados.push(m.barrio);
    return [];
  });
  const e = { ...estado, mejoras };
  const libres = plantilla.lugares.filter(
    (barrio) =>
      !protegido(e, barrio) &&
      !fallados.includes(barrio) &&
      !estado.reclamos.some((r) => r.plantillaId === plantilla.id && r.barrio === barrio),
  );
  const inundados: string[] = [];
  while (inundados.length < barriosQueSeInundan(estado) && libres.length > 0) {
    inundados.push(...libres.splice(sortear(libres.length), 1));
  }
  let id = estado.proximoReclamo;
  const anegados = [...fallados, ...inundados];
  const suceso: Suceso = inundados.length
    ? {
        tipo: "temporal",
        texto: `Temporal: se anegaron ${inundados.join(", ")}.`,
        detalle: inundados[0],
      }
    : { tipo: "temporal", texto: "Temporal: los desagües aguantaron.", detalle: "" };
  const fallas: Suceso[] = fallados.map((barrio) => ({
    tipo: "temporal",
    texto: `Obra mala: el drenaje de ${barrio} falló. Rehacerlo cuesta la mitad.`,
    detalle: barrio,
  }));
  return {
    ...estado,
    ...(estado.mejoras && { mejoras }),
    azar: semilla(),
    reclamos: [
      ...estado.reclamos,
      ...anegados.map((barrio) => ({
        id: id++,
        plantillaId: plantilla.id,
        barrio,
        gravedad: "nuevo" as const,
        ...(fallados.includes(barrio) && { malaObra: true }),
      })),
    ],
    proximoReclamo: id,
    // El agua nueva reemplaza al parche que estaba por vencer.
    pendientes: estado.pendientes.filter(
      (p) => p.plantillaId !== plantilla.id || !anegados.includes(p.barrio),
    ),
    novedades: [...estado.novedades, ...fallas, suceso],
  };
}

function periodicos(estado: Estado): Estado {
  let e = estado;
  for (const p of plantillas) {
    if (!p.porCalendario) continue;
    const { desde, cada } = p.porCalendario;
    if (e.mes < desde || (e.mes - desde) % cada !== 0) continue;
    const yaEsta = [...e.reclamos, ...e.pendientes].some((r) => r.plantillaId === p.id);
    // Con la obra empezada no vuelve a salir; los parches ya dados siguen hasta que termine.
    const obraEnCurso = e.obras.some((o) => o.obraId === p.id);
    if (yaEsta || obraEnCurso || loResuelveLaObra(p.id, e.obras)) continue;
    const id = e.proximoReclamo;
    const nuevos = p.lugares.map((barrio, i) => ({
      id: id + i,
      plantillaId: p.id,
      barrio,
      gravedad: "nuevo" as const,
    }));
    e = { ...e, reclamos: [...e.reclamos, ...nuevos], proximoReclamo: id + nuevos.length };
  }
  return e;
}

export const eventosDelMes = (estado: Estado): Estado => periodicos(temporal(estado));
