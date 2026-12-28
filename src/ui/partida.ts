/** Panel de juego. Las reglas están en src/core. */
import { cuotas, gastosFijos, ingresos } from "../core/caja";
import { config } from "../core/config";
import { deserializar, serializar } from "../core/guardado";
import { cerrarMes, iniciarObra, nuevaPartida, resolverReclamo } from "../core/juego";
import { cuotaDe } from "../core/obras";
import { costoDe, plantillaDe } from "../core/reclamos";
import { obras, type Estado, type Obra, type Reclamo, type Resultado } from "../core/tipos";
import type { Mapa } from "./mapa";
import { claveDeReclamo, marcadoresDe, type Marcador } from "./marcadores";

const CLAVE = "intendencia-santa-rosa";
const GRAVEDAD = { nuevo: "Nuevo", grave: "Grave", protesta: "Protesta" };
const FINALES = {
  caja: "La caja estuvo en rojo dos meses seguidos. Te intervinieron la municipalidad.",
  aprobacion: "La aprobación se derrumbó. Tuviste que dejar el cargo.",
  mandato: "Terminaste tu mandato.",
};

const plata = (n: number) => `$${n.toLocaleString("es-AR")} M`;
const meses = (n: number) => (n === 1 ? "1 mes" : `${n} meses`);

function crear<K extends keyof HTMLElementTagNameMap>(
  etiqueta: K,
  texto = "",
  clase = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(etiqueta);
  e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

function boton(texto: string, alTocar: () => void, clase = "") {
  const b = crear("button", texto, clase);
  b.type = "button";
  b.addEventListener("click", alTocar);
  return b;
}

// El navegador puede tener bloqueado el almacenamiento: se juega igual, sin guardar.
function leer(): string | null {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

function guardar(estado: Estado | undefined) {
  try {
    if (estado) localStorage.setItem(CLAVE, serializar(estado));
    else localStorage.removeItem(CLAVE);
  } catch (error) {
    console.warn("No se pudo guardar la partida", error);
  }
}

export function iniciarPartida(contenedor: HTMLElement, mapa: Mapa) {
  const texto = leer();
  let estado = texto ? deserializar(texto) : undefined;
  let aviso = texto && !estado ? "La partida guardada es de una versión anterior o está dañada. Empezá una nueva." : "";

  let barrioElegido: string | undefined;
  let elegido: string | undefined;
  let obrasAbiertas = false;
  let mesEncuadrado: number | undefined;

  function irA(selector: string) {
    contenedor.querySelector(selector)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function tocarMarcador(m: Marcador) {
    elegido = m.clave;
    const [tipo, id] = m.clave.split(":");
    if (tipo === "obra") obrasAbiertas = true;
    mapa.elegirBarrio(m.barrio, false); // redibuja el panel
    irA(`[data-${tipo}="${id}"]`);
  }

  function verReclamo(r: Reclamo) {
    elegido = claveDeReclamo(r);
    mapa.elegirBarrio(r.barrio, false);
    mapa.irAMarcador(elegido);
    // Si el mapa no queda fijo (compu o pantalla baja), se sube a mirarlo.
    const contenedorMapa = document.querySelector("#mapa")!;
    if (contenedorMapa.getBoundingClientRect().bottom < 100) contenedorMapa.scrollIntoView();
  }

  function cambiar(nuevo: Estado | undefined) {
    estado = nuevo;
    aviso = "";
    guardar(estado);
    dibujar();
  }

  function aplicar(resultado: Resultado) {
    if (resultado.ok) cambiar(resultado.estado);
    else {
      aviso = resultado.motivo;
      dibujar();
    }
  }

  const empezar = () => {
    mesEncuadrado = undefined;
    cambiar(nuevaPartida(mapa.barrios, Math.floor(Math.random() * 2 ** 32)));
  };

  function tarjeta(e: Estado, r: Reclamo) {
    const p = plantillaDe(r);
    const marcado = elegido === claveDeReclamo(r) ? " elegido" : "";
    const t = crear("article", "", `reclamo ${r.gravedad}${marcado}`);
    t.dataset.reclamo = String(r.id);
    const ver = boton(`📍 ${r.barrio}`, () => verReclamo(r), "enlace");
    ver.dataset.foco = `ver:${r.id}`;
    t.append(
      crear("h3", `${p.icono} ${p.titulo}`),
      ver,
      crear("p", p.descripcion),
    );
    if (r.arreglo) {
      t.append(crear("p", `En obra: falta ${meses(r.arreglo.mesesRestantes)}.`, "estado"));
      return t;
    }
    if (r.volvio) t.append(crear("p", "Volvió: el parche no aguantó.", "estado"));
    if (r.gravedad !== "nuevo") t.append(crear("p", GRAVEDAD[r.gravedad], "estado"));
    for (const o of p.opciones) {
      const plazo = o.vuelveEn
        ? `parche: vuelve en ${meses(o.vuelveEn)}`
        : o.meses === 0
          ? "en el acto"
          : meses(o.meses);
      const opcion = boton(
        `${o.texto} · ${plata(costoDe(o, r, e.mes))} · +${o.aprobacion} · ${plazo}`,
        () => aplicar(resolverReclamo(e, r.id, o.id)),
      );
      opcion.dataset.foco = `opcion:${r.id}:${o.id}`;
      t.append(opcion);
    }
    return t;
  }

  function tarjetaDeObra(e: Estado, obra: Obra) {
    const enMarcha = e.obras.find((o) => o.obraId === obra.id);
    const t = crear("article", "", "obra");
    t.dataset.obra = obra.id;
    if (elegido === `obra:${obra.id}`) t.classList.add("elegido");
    t.append(crear("h3", `${obra.icono} ${obra.nombre}`));
    if (enMarcha) {
      const donde = enMarcha.barrio ? ` en ${enMarcha.barrio}` : "";
      const avance = enMarcha.terminada
        ? `Terminada${donde}.`
        : `En marcha${donde}: cuota ${enMarcha.cuotasPagadas} de ${obra.cuotas} pagada.`;
      t.append(crear("p", avance, "estado"));
      return t;
    }
    const cuota = cuotaDe(obra.id, e.mes);
    t.append(
      crear("p", `${obra.cuotas} cuotas de ${plata(cuota)}. +${obra.aprobacion} al terminar.`),
    );
    if (obra.grande) {
      t.append(crear("p", "Necesita la aprobación del Concejo.", "estado"));
      return t;
    }
    const empezarObra = boton(
      barrioElegido ? `Empezar en ${barrioElegido}` : "Elegí un barrio en el mapa",
      () => aplicar(iniciarObra(e, obra.id, barrioElegido!)),
    );
    empezarObra.disabled = !barrioElegido;
    empezarObra.dataset.foco = `obra:${obra.id}`;
    t.append(empezarObra);
    return t;
  }

  function seccionDeObras(e: Estado) {
    const seccion = crear("details", "", "obras");
    seccion.open = obrasAbiertas;
    seccion.addEventListener("toggle", () => (obrasAbiertas = seccion.open));
    seccion.append(crear("summary", "Obras"), ...obras.map((o) => tarjetaDeObra(e, o)));
    return seccion;
  }

  function resumen(e: Estado) {
    const { mes, ingresos, gastos, cuotas, cambioDeAprobacion, sucesos } = e.resumen!;
    const caja = crear("section", "", "resumen");
    const signo = cambioDeAprobacion > 0 ? "+" : "";
    const lista = crear("ul");
    lista.append(...sucesos.map((s) => crear("li", s)));
    caja.append(
      crear("h3", `Cierre del mes ${mes}`),
      crear("p", `Entró ${plata(ingresos)}. Salió ${plata(gastos + cuotas)}.`),
      crear("p", `Aprobación: ${signo}${cambioDeAprobacion}.`),
      lista,
    );
    return caja;
  }

  function dibujarMapa() {
    const e = estado;
    mapa.mostrarMarcadores(e ? marcadoresDe(e) : [], elegido, tocarMarcador);
    // Cada mes se acomoda el mapa una vez para que se vean los reclamos.
    if (e && !e.fin && e.mes !== mesEncuadrado) {
      mesEncuadrado = e.mes;
      mapa.encuadrarMarcadores();
    }
  }

  function dibujar() {
    const foco = (document.activeElement as HTMLElement | null)?.dataset.foco;
    dibujarPanel();
    dibujarMapa();
    if (foco) {
      contenedor.querySelector<HTMLElement>(`[data-foco="${foco}"]`)?.focus({ preventScroll: true });
    }
  }

  function dibujarPanel() {
    contenedor.replaceChildren();
    if (aviso) {
      const alerta = crear("p", aviso, "aviso");
      alerta.role = "alert";
      contenedor.append(alerta);
    }
    const e = estado;
    if (!e) {
      contenedor.append(
        crear("p", `Vas a gobernar la ciudad durante ${config.mesesDeMandato} meses.`),
        boton("Empezar", empezar),
      );
      return;
    }

    const marcador = crear("p", "", "marcador");
    marcador.append(
      crear("span", `Mes ${e.mes}/${config.mesesDeMandato}`),
      crear("span", `Caja ${plata(e.caja)}`, e.caja < 0 ? "rojo" : ""),
      crear("span", `Aprobación ${e.aprobacion}%`),
    );
    contenedor.append(marcador);

    if (e.fin) {
      contenedor.append(crear("h2", FINALES[e.fin.motivo]));
      if (e.fin.motivo === "mandato") {
        contenedor.append(crear("p", `Puntaje: ${e.fin.puntaje} de 100.`, "puntaje"));
      }
      contenedor.append(resumen(e), boton("Jugar de nuevo", empezar));
      return;
    }

    if (e.resumen) contenedor.append(resumen(e));
    contenedor.append(
      crear(
        "p",
        `Este mes entran ${plata(ingresos(e))} y salen ${plata(gastosFijos(e) + cuotas(e))}.`,
      ),
      crear("h2", "Reclamos"),
      ...e.reclamos.map((r) => tarjeta(e, r)),
      seccionDeObras(e),
      boton("Cerrar mes", () => {
        aplicar(cerrarMes(e));
        contenedor.scrollIntoView();
      }),
      boton(
        "Abandonar partida",
        () => {
          if (window.confirm("¿Borrar esta partida?")) cambiar(undefined);
        },
        "enlace",
      ),
    );
  }

  dibujar();
  return {
    elegirBarrio(barrio: string | undefined) {
      barrioElegido = barrio;
      dibujar();
    },
  };
}
