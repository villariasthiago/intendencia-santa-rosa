/** Panel de juego. Las reglas están en src/core. */
import { cuotas, gastosFijos, ingresos } from "../core/caja";
import { claveDe } from "../core/concejo";
import { config } from "../core/config";
import { deserializar, serializar } from "../core/guardado";
import {
  cerrarMes,
  iniciarObra,
  nuevaPartida,
  proponerOrdenanza,
  recuento,
  resolverReclamo,
} from "../core/juego";
import { cuotaDe } from "../core/obras";
import { tocaPresupuesto } from "../core/presupuesto";
import { costoDe, plantillaDe } from "../core/reclamos";
import { concejales, obras, partidos, type Estado, type Obra, type Reclamo, type Resultado } from "../core/tipos";
import { ORDENANZAS, seccionDeConcejo } from "./concejo";
import { tapa } from "./diario";
import { bancas, boton, crear, meses, plata } from "./dom";
import { resultado } from "./final";
import type { Mapa } from "./mapa";
import { claveDeReclamo, marcadoresDe, type Marcador } from "./marcadores";

const CLAVE = "intendencia-santa-rosa";
const GRAVEDAD = { nuevo: "Nuevo", grave: "Grave", protesta: "Protesta" };
const PESTANAS = { reclamos: "Reclamos", obras: "Obras", concejo: "Concejo" };
type Pestana = keyof typeof PESTANAS;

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
  let pestana: Pestana = "reclamos";
  let ordenanza = claveDe(ORDENANZAS[0]);
  let mensaje = "";
  let mesEncuadrado: number | undefined;

  // El diario y el final se muestran por encima de todo.
  const dialogo = crear("dialog", "", "ventana");
  document.body.append(dialogo);

  function abrir(contenido: HTMLElement, textoDelBoton: string, alCerrar?: () => void) {
    const cerrar = boton(textoDelBoton, () => {
      dialogo.close();
      alCerrar?.();
    });
    dialogo.replaceChildren(contenido, cerrar);
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
  }

  const verDiario = () => abrir(tapa(estado!.resumen!), "Seguir");
  const verResultado = () =>
    abrir(resultado(estado!), "Jugar de nuevo", () => volverAElegir());

  function irA(selector: string) {
    contenedor.querySelector(selector)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function tocarMarcador(m: Marcador) {
    elegido = m.clave;
    const [tipo, id] = m.clave.split(":");
    pestana = tipo === "obra" ? "obras" : "reclamos";
    mapa.elegirBarrio(m.barrio, false); // redibuja el panel
    irA(`[data-${tipo}="${id}"]`);
  }

  function cambiarPestana(nueva: Pestana) {
    pestana = nueva;
    mensaje = "";
    dibujar();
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
    mensaje = "";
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

  const empezar = (partido: string) => {
    mesEncuadrado = undefined;
    pestana = "reclamos";
    cambiar(nuevaPartida(mapa.barrios, Math.floor(Math.random() * 2 ** 32), partido));
  };

  const volverAElegir = () => cambiar(undefined);

  function pantallaDeInicio() {
    const inicio = crear("section", "", "inicio");
    inicio.append(
      crear("p", `Vas a gobernar la ciudad durante ${config.mesesDeMandato} meses.`),
      crear("h2", "¿Por qué partido?"),
      ...partidos.map((p) => {
        const propias = concejales.filter((c) => c.partido === p.id).length;
        const texto = `${p.nombre} · ${bancas(propias)} propia${propias === 1 ? "" : "s"}`;
        return boton(texto, () => empezar(p.id), "opcion", `partido:${p.id}`);
      }),
      crear("p", "La banca de LLA es un escenario hipotético: no compitió por el Concejo en 2023."),
    );
    return inicio;
  }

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
    const hechas = e.obras.filter((o) => o.obraId === obra.id);
    const enMarcha = hechas.find((o) => !o.terminada);
    const terminadas = hechas.filter((o) => o.terminada);
    const t = crear("article", "", "obra");
    t.dataset.obra = obra.id;
    if (elegido?.startsWith(`obra:${obra.id}:`)) t.classList.add("elegido");
    t.append(crear("h3", `${obra.icono} ${obra.nombre}`));
    if (terminadas.length > 0) {
      const barrios = terminadas.flatMap((o) => o.barrio ?? []).join(", ");
      t.append(crear("p", barrios ? `Terminada en: ${barrios}.` : "Terminada.", "estado"));
    }
    if (enMarcha) {
      const donde = enMarcha.barrio ? ` en ${enMarcha.barrio}` : "";
      const avance = `En marcha${donde}: cuota ${enMarcha.cuotasPagadas} de ${obra.cuotas} pagada.`;
      t.append(crear("p", avance, "estado"));
      return t;
    }
    if (obra.grande && terminadas.length > 0) return t;
    const cuota = cuotaDe(obra.id, e.mes);
    t.append(
      crear("p", `${obra.cuotas} cuotas de ${plata(cuota)}. +${obra.aprobacion} al terminar.`),
    );
    const promesa = e.compromisos.find((c) => c.obraId === obra.id && !c.cumplido);
    if (promesa) t.append(crear("p", "Prometida en el Concejo.", "estado"));
    if (obra.grande) {
      t.append(
        crear("p", "Necesita la aprobación del Concejo."),
        boton("Tratarla en el Concejo", () => {
          ordenanza = `obra:${obra.id}`;
          cambiarPestana("concejo");
          irA(".concejo");
        }),
      );
      return t;
    }
    const empezarObra = boton(
      barrioElegido ? `Empezar en ${barrioElegido}` : "Elegí un barrio en el mapa",
      () => aplicar(iniciarObra(e, obra.id, barrioElegido!)),
    );
    empezarObra.disabled = !barrioElegido || terminadas.some((o) => o.barrio === barrioElegido);
    empezarObra.dataset.foco = `obra:${obra.id}`;
    t.append(empezarObra);
    return t;
  }

  function seccionDeObras(e: Estado) {
    const seccion = crear("section", "", "obras");
    seccion.append(...obras.map((o) => tarjetaDeObra(e, o)));
    return seccion;
  }

  function contenidoDePestana(e: Estado) {
    if (pestana === "obras") return seccionDeObras(e);
    if (pestana === "concejo") {
      return seccionDeConcejo(e, ordenanza, {
        elegir(clave) {
          ordenanza = clave;
          mensaje = "";
          dibujar();
        },
        votar(o) {
          const r = proponerOrdenanza(e, o);
          if (!r.ok) return aplicar(r);
          const texto = `${r.aprobada ? "Aprobada" : "Rechazada"}: ${recuento(r.aprobada, r.votos)}.`;
          cambiar(r.estado);
          mensaje = texto;
          dibujar();
        },
        aplicar,
      });
    }
    const seccion = crear("section");
    seccion.append(...e.reclamos.map((r) => tarjeta(e, r)));
    return seccion;
  }

  function barraDePestanas(e: Estado) {
    const barra = crear("nav", "", "pestanas");
    for (const [id, nombre] of Object.entries(PESTANAS) as [Pestana, string][]) {
      const cuantos = id === "reclamos" ? ` (${e.reclamos.length})` : "";
      const b = boton(nombre + cuantos, () => cambiarPestana(id), "opcion", `pestana:${id}`);
      b.setAttribute("aria-pressed", String(id === pestana));
      barra.append(b);
    }
    return barra;
  }

  function cerrarElMes(e: Estado) {
    pestana = "reclamos";
    aplicar(cerrarMes(e));
    contenedor.scrollIntoView();
    if (estado?.fin) verResultado();
    else verDiario();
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
      contenedor.append(pantallaDeInicio());
      return;
    }

    const marcador = crear("p", "", "marcador");
    marcador.append(
      crear("span", `Año ${Math.ceil(e.mes / 12)} · Mes ${e.mes}/${config.mesesDeMandato}`),
      crear("span", `Caja ${plata(e.caja)}`, e.caja < 0 ? "rojo" : ""),
      crear("span", `Aprobación ${e.aprobacion}%`),
    );
    if (e.fin) {
      contenedor.append(marcador, boton("Ver el resultado", verResultado));
      contenedor.append(boton("Jugar de nuevo", volverAElegir));
      return;
    }

    const propio = partidos.find((p) => p.id === e.partido)!.nombre;
    contenedor.append(
      crear("p", `Gobernás por ${propio}.`),
      crear(
        "p",
        `Este mes entran ${plata(ingresos(e))} y salen ${plata(gastosFijos(e) + cuotas(e))}.`,
      ),
    );
    if (tocaPresupuesto(e)) {
      const limite = e.mes % 12 === 0 ? "Es el último mes: si no se aprueba, se prorroga." : "Hay tiempo hasta diciembre.";
      contenedor.append(
        crear("p", `Toca aprobar el presupuesto del año que viene. ${limite}`, "estado"),
        boton("Ir al presupuesto", () => {
          ordenanza = "presupuesto";
          cambiarPestana("concejo");
          irA(".concejo");
        }),
      );
    }
    if (e.prorrogado) {
      contenedor.append(
        crear("p", "Presupuesto prorrogado: tasas congeladas y sin obras grandes este año.", "estado"),
      );
    }
    if (e.resumen) contenedor.append(boton("Leer el último diario", verDiario, "enlace"));
    contenedor.append(barraDePestanas(e));
    if (mensaje) {
      const nota = crear("p", mensaje, "estado");
      nota.role = "status";
      contenedor.append(nota);
    }
    const barra = crear("div", "", "barra");
    barra.append(marcador, boton("Cerrar mes", () => cerrarElMes(e), "", "cerrar"));
    contenedor.append(
      contenidoDePestana(e),
      boton(
        "Abandonar partida",
        () => {
          if (window.confirm("¿Borrar esta partida?")) cambiar(undefined);
        },
        "enlace",
      ),
      barra,
    );
  }

  dibujar();
  if (estado?.fin) verResultado();
  return {
    elegirBarrio(barrio: string | undefined) {
      barrioElegido = barrio;
      dibujar();
    },
  };
}
