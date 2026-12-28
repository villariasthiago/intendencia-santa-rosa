/** Panel de juego mínimo. Las reglas están en src/core. */
import { cuotas, gastosFijos, ingresos } from "../core/caja";
import { config } from "../core/config";
import { deserializar, serializar } from "../core/guardado";
import { cerrarMes, nuevaPartida, resolverReclamo } from "../core/juego";
import { costoDe, plantillaDe } from "../core/reclamos";
import type { Estado, Reclamo, Resultado } from "../core/tipos";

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

export function iniciarPartida(
  contenedor: HTMLElement,
  barrios: string[],
  verBarrio: (barrio: string) => void,
) {
  const texto = leer();
  let estado = texto ? deserializar(texto) : undefined;
  let aviso = texto && !estado ? "La partida guardada es de una versión anterior o está dañada. Empezá una nueva." : "";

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

  const empezar = () => cambiar(nuevaPartida(barrios, Math.floor(Math.random() * 2 ** 32)));

  function tarjeta(e: Estado, r: Reclamo) {
    const p = plantillaDe(r);
    const t = crear("article", "", `reclamo ${r.gravedad}`);
    t.append(
      crear("h3", p.titulo),
      boton(`📍 ${r.barrio}`, () => verBarrio(r.barrio), "enlace"),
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
      t.append(
        boton(
          `${o.texto} · ${plata(costoDe(o, r, e.mes))} · +${o.aprobacion} · ${plazo}`,
          () => aplicar(resolverReclamo(e, r.id, o.id)),
        ),
      );
    }
    return t;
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

  function dibujar() {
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
}
