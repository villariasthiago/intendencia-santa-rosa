/** Pantallas previas al mes 1: alianza, lista, estimación y elección. */
import {
  ALIADOS,
  PROPIO,
  armadoInicial,
  asumir,
  bancasDe,
  concejoDe,
  elegir,
  enAlianza,
  estimar,
  lugaresDe,
  impedimentoDeLista,
  nombrar,
  type Armado,
  type Candidatura,
  type ResultadoElectoral,
} from "../core/campania";
import { config } from "../core/config";
import { partidos, type Concejal, type Gobierno, type PartidoId } from "../core/tipos";
import datos from "../data/elecciones.json";
import { AVISO_DE_FICCION } from "./acerca";
import { bancas, boton, crear } from "./dom";

const nombreDe = (id: string) =>
  id === "alianza" ? "Tu lista" : partidos.find((p) => p.id === id)!.nombre;
const porciento = (n: number) =>
  `${n.toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;

function tabla(filas: string[][]) {
  const t = crear("table");
  for (const celdas of filas) {
    const fila = t.insertRow();
    for (const texto of celdas) fila.insertCell().textContent = texto;
  }
  return t;
}

export function crearCampania(alAsumir: (g: Gobierno) => void, redibujar: () => void) {
  let armado: Armado = armadoInicial();
  let resultado: ResultadoElectoral | undefined;
  let preside: string | undefined;

  function cambiarArmado(nuevo: Armado) {
    armado = nuevo;
    redibujar();
  }

  function invitar(partido: PartidoId) {
    if (!armado.aliados.includes(partido)) {
      return cambiarArmado({ ...armado, aliados: [...armado.aliados, partido] });
    }
    // Al irse un aliado, sus lugares pasan a LLA.
    cambiarArmado({
      aliados: armado.aliados.filter((p) => p !== partido),
      lista: armado.lista.map((p) => (p === partido ? PROPIO : p)),
    });
  }

  function seccionDeAlianza() {
    const seccion = crear("section", "", "alianza");
    seccion.append(crear("h2", "1. Alianza"), crear("p", "LLA está siempre. Tocá para sumar o sacar."));
    for (const p of ALIADOS) {
      const invitado = armado.aliados.includes(p);
      const estado = !invitado ? "afuera" : enAlianza(armado).includes(p) ? "adentro" : "no acepta todavía";
      const b = boton(`${nombreDe(p)}: ${estado}`, () => invitar(p), "opcion", `aliado:${p}`);
      b.setAttribute("aria-pressed", String(invitado));
      seccion.append(b);
      if (invitado) {
        const vice = armado.lista[0] === p ? " Tiene el vice." : "";
        const texto = `Lugares entre los primeros ${datos.lugaresConChance}: ${lugaresDe(armado, p)}.${vice}`;
        seccion.append(crear("p", texto));
      }
    }
    seccion.append(
      crear(
        "p",
        `A cada aliado le alcanza con un lugar entre los primeros ${datos.lugaresConChance}. Sin ninguno aporta menos y se puede ir antes. El partido del vice aporta un ${Math.round((datos.aporteExtraDelVice - 1) * 100)}% más.`,
      ),
    );
    return seccion;
  }

  function seccionDeLista() {
    const seccion = crear("section", "", "lista");
    seccion.append(crear("h2", "2. Lista de concejales"));
    const opciones = [PROPIO, ...armado.aliados];
    nombrar(armado.lista).forEach((persona, i) => {
      const etiqueta = crear("label", `${i + 1}. ${persona.nombre}${i === 0 ? " (vice)" : ""}`);
      const selector = crear("select");
      selector.dataset.foco = `lugar:${i}`;
      selector.append(...opciones.map((p) => new Option(nombreDe(p), p)));
      selector.value = armado.lista[i];
      selector.addEventListener("change", () => {
        const lista = armado.lista.map((p, j) => (j === i ? (selector.value as PartidoId) : p));
        cambiarArmado({ ...armado, lista });
      });
      etiqueta.append(selector);
      seccion.append(etiqueta);
    });
    return seccion;
  }

  function composicion(concejales: Concejal[]) {
    return partidos
      .map((p) => [p.nombre, concejales.filter((c) => c.partido === p.id).length] as const)
      .filter(([, n]) => n > 0)
      .map(([nombre, n]) => `${nombre} ${n}`)
      .join(", ");
  }

  function seccionDeEstimacion() {
    const seccion = crear("section", "", "estimacion");
    const candidaturas: Candidatura[] = estimar(armado);
    const reparto = bancasDe(candidaturas);
    const otros = 100 - candidaturas.reduce((s, c) => s + c.porcentaje, 0);
    const concejo = concejoDe(
      armado,
      candidaturas.map((c, i) => ({ id: c.id, bancas: reparto[i] })),
    );
    seccion.append(
      crear("h2", "3. Estimación"),
      tabla([
        ...candidaturas.map((c, i) => [nombreDe(c.id), porciento(c.porcentaje), bancas(reparto[i])]),
        ["Otros", porciento(otros), ""],
      ]),
      crear("p", `Margen de error: ±${datos.margen} puntos por lista.`),
      crear("p", `De tu lista entrarían: ${composicion(concejo.concejales.slice(0, concejo.propios))}.`),
    );
    const motivo = impedimentoDeLista(armado);
    if (motivo) seccion.append(crear("p", motivo, "aviso"));
    const votar = boton("Ir a la elección", () => {
      resultado = elegir(armado, Math.floor(Math.random() * 2 ** 32));
      preside = undefined;
      redibujar();
      document.querySelector("#panel .cuerpo")?.scrollTo(0, 0);
    }, "principal", "eleccion");
    votar.disabled = !!motivo;
    seccion.append(votar);
    return seccion;
  }

  function pantallaDeResultado(r: ResultadoElectoral) {
    const seccion = crear("section", "", "resultado");
    const concejo = concejoDe(armado, r.candidaturas);
    const deLaLista = concejo.concejales.slice(0, concejo.propios);
    seccion.append(
      crear("h2", r.gano ? "Ganaste la intendencia" : "Perdiste la elección"),
      tabla(r.candidaturas.map((c) => [nombreDe(c.id), porciento(c.porcentaje), bancas(c.bancas)])),
    );
    const listado = (titulo: string, gente: Concejal[]) => {
      if (gente.length === 0) return;
      const ul = crear("ul");
      ul.append(...gente.map((c) => crear("li", `${c.nombre} (${nombreDe(c.partido)})`)));
      seccion.append(crear("h3", titulo), ul);
    };
    if (r.gano) {
      seccion.append(crear("p", `Viceintendente: ${deLaLista[0].nombre}.`, "estado"));
    }
    listado("Entraron de tu lista", deLaLista);
    listado("Quedaron afuera", concejo.afuera);
    seccion.append(
      crear("h3", "Concejo"),
      crear("p", `${composicion(concejo.concejales)}.`),
    );
    if (r.gano) {
      const etiqueta = crear("label", "¿Quién preside el Concejo?");
      const selector = crear("select");
      selector.dataset.foco = "preside";
      selector.append(
        ...deLaLista.map((c) => new Option(`${c.nombre} (${nombreDe(c.partido)})`, c.id)),
      );
      selector.value = preside ?? deLaLista[0].id;
      selector.addEventListener("change", () => (preside = selector.value));
      etiqueta.append(selector);
      seccion.append(
        etiqueta,
        boton(`Asumir en enero de ${config.anioDeAsuncion}`, () =>
          alAsumir(asumir(armado, concejo, preside)),
        "principal", "asumir"),
      );
    } else {
      seccion.append(
        boton("Rearmar la lista", () => {
          resultado = undefined;
          redibujar();
        }),
      );
    }
    return seccion;
  }

  /** En qué paso se está: la alianza y la lista se arman juntas, antes de la elección. */
  function pasos(actual: 1 | 3) {
    const lista = crear("ol", "", "pasos");
    ["Alianza", "Lista", "Elección"].forEach((nombre, i) => {
      const paso = crear("li", `${i + 1}. ${nombre}`);
      if (actual === 3 ? i === 2 : i < 2) paso.setAttribute("aria-current", "step");
      lista.append(paso);
    });
    return lista;
  }

  /** La estimación en una línea, siempre a la vista mientras se arma la lista. */
  function resumen() {
    const candidaturas = estimar(armado);
    const reparto = bancasDe(candidaturas);
    const texto = candidaturas
      .map((c, i) => `${nombreDe(c.id)} ${porciento(c.porcentaje)} (${bancas(reparto[i])})`)
      .slice(0, 2)
      .join(" · ");
    const p = crear("p", `Estimación: ${texto}`, "estimacion-fija");
    p.role = "status";
    return p;
  }

  return {
    reiniciar() {
      armado = armadoInicial();
      resultado = undefined;
    },
    pantalla() {
      if (resultado) {
        const seccion = pantallaDeResultado(resultado);
        seccion.prepend(pasos(3));
        return seccion;
      }
      const seccion = crear("div", "", "campania");
      const armar = crear("div", "", "armar");
      armar.append(seccionDeAlianza(), seccionDeLista());
      const columnas = crear("div", "", "columnas-de-campania");
      columnas.append(armar, seccionDeEstimacion());
      seccion.append(
        pasos(1),
        crear("p", AVISO_DE_FICCION, "estado"),
        crear("p", "2027: sos candidato a intendente por LLA y enfrente está el PJ. Los votos son ficticios."),
        crear(
          "p",
          "Algunos nombres aluden a concejales actuales. Su conducta, sus intereses y sus lealtades son inventados.",
          "suave",
        ),
        resumen(),
        columnas,
      );
      return seccion;
    },
  };
}
