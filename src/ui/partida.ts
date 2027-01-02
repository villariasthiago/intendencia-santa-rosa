/** La partida: estado, guardado y qué se ve en cada parte de la pantalla. Las reglas están en src/core. */
import { claveDe } from "../core/concejo";
import { deserializar, serializar } from "../core/guardado";
import { cerrarMes, nuevaPartida, proponerOrdenanza, recuento } from "../core/juego";
import { tocaPresupuesto } from "../core/presupuesto";
import type { Estado, Gobierno, Resultado } from "../core/tipos";
import { acercaDelJuego } from "./acerca";
import { crearCampania } from "./campania";
import { ORDENANZAS, seccionDeConcejo } from "./concejo";
import type { Contexto } from "./contexto";
import { cuadrasElegidas, dejarDeElegir, eligiendoCuadras, empezarAElegir, tocarCuadra } from "./cuadras";
import { tapa } from "./diario";
import { boton, crear } from "./dom";
import { resultado } from "./final";
import { icono } from "./iconos";
import type { Mapa } from "./mapa";
import { ANCHAS, botonDeCerrar, indicadores, menu, meses48, SECCIONES, type Seccion } from "./marco";
import { claveDeReclamo, marcadoresDe, type Marcador } from "./marcadores";
import { siguienteSinDecidir } from "./linea";
import { abrirObra, seccionDeObras } from "./obras";
import { seccionDeMunicipio } from "./municipio";
import { seccionDePresupuesto } from "./presupuesto";
import { reclamoActual, seccionDeReclamos } from "./reclamos";

const CLAVE = "intendencia-santa-rosa";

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

export function iniciarPartida(mapa: Mapa, lugar: HTMLElement) {
  const texto = leer();
  let estado = texto ? deserializar(texto) : undefined;
  let aviso = texto && !estado ? "La partida guardada es de una versión anterior o está dañada. Empezá una nueva." : "";

  const porId = (id: string) => document.getElementById(id)!;
  const arriba = porId("arriba");
  const navegacion = porId("menu");
  const panel = porId("panel");
  const abajo = porId("abajo");
  const zonaDelMapa = porId("mapa");

  let barrioElegido: string | undefined;
  let elegido: string | undefined;
  /** La sección abierta; sin ninguna, se ve todo el mapa. */
  let seccion: Seccion | undefined = "reclamos";
  let dibujada: Seccion | undefined;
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
    }, "principal");
    dialogo.replaceChildren(contenido, cerrar);
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
  }

  const verDiario = () => abrir(tapa(estado!.resumen!), "Seguir");
  const verResultado = () =>
    abrir(resultado(estado!), "Jugar de nuevo", () => volverAElegir());

  const verAcerca = () => {
    const menuChico = arriba.querySelector<HTMLDetailsElement>("details[open]");
    if (menuChico) menuChico.open = false;
    abrir(acercaDelJuego(), "Volver al juego");
  };

  function ver(nueva: Seccion | undefined) {
    dejarDeElegir();
    seccion = nueva;
    mensaje = "";
    dibujar();
  }

  function mostrarEnPanel(selector: string) {
    panel.querySelector(selector)?.scrollIntoView({ block: "nearest" });
  }

  function tocarMarcador(m: Marcador) {
    dejarDeElegir();
    elegido = m.clave;
    const [tipo, id] = m.clave.split(":");
    // Lo que ya está en marcha, obra o reclamo resuelto, se ve en Obras.
    const resuelto = tipo === "reclamo" && !!estado?.reclamos.find((r) => r.id === Number(id))?.arreglo;
    seccion = tipo === "obra" || resuelto ? "obras" : "reclamos";
    if (tipo === "obra") abrirObra(id);
    mapa.elegirBarrio(m.barrio, false); // redibuja el panel
    if (tipo === "obra") mostrarEnPanel(`[data-obra="${id}"]`);
    else if (resuelto) mostrarEnPanel(`[data-reclamo="${id}"]`);
    else panel.scrollTop = 0;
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

  const asumirGobierno = (gobierno: Gobierno) => {
    dejarDeElegir();
    mesEncuadrado = undefined;
    seccion = "reclamos";
    dibujada = undefined;
    cambiar(nuevaPartida(mapa.barrios, Math.floor(Math.random() * 2 ** 32), gobierno));
    abrir(loQueHeredas(), "Empezar a gobernar");
  };
  function loQueHeredas() {
    const texto = crear("section");
    texto.append(
      crear("h2", "Lo que heredás"),
      crear(
        "p",
        "La ciudad arrastra problemas publicados en 2025 y 2026. El juego no afirma que en 2028 sigan igual.",
      ),
      crear(
        "p",
        "El presupuesto 2027 se aprobó sin deuda nueva, con una moratoria vigente hasta enero de 2027. " +
          "En 2026 se había recategorizado al personal municipal.",
      ),
      crear("p", "Cada tarjeta dice a quién le toca. Costos, plazos y efectos son ficticios."),
    );
    return texto;
  }
  const campania = crearCampania(asumirGobierno, () => dibujar());

  const volverAElegir = () => {
    dejarDeElegir();
    campania.reiniciar();
    seccion = "reclamos";
    cambiar(undefined);
  };

  const abandonar = () => {
    if (window.confirm("¿Borrar esta partida?")) volverAElegir();
  };

  const irAlPresupuesto = () => {
    ordenanza = "presupuesto";
    ver("concejo");
  };

  const contexto = (): Contexto => ({
    mapa,
    elegido,
    barrio: barrioElegido,
    lugar,
    cambiar,
    aplicar,
    dibujar,
    decidir(r, resultado) {
      if (!resultado.ok) return aplicar(resultado);
      const siguiente = siguienteSinDecidir(estado!.reclamos, resultado.estado.reclamos, r.id);
      const proximo = resultado.estado.reclamos.find((x) => x.id === siguiente);
      elegido = proximo && claveDeReclamo(proximo);
      cambiar(resultado.estado);
      panel.scrollTop = 0;
      // El foco sigue al que viene; si no queda ninguno, queda en "Cerrar mes".
      const destino = proximo
        ? `[data-foco="ficha:${proximo.id}"]`
        : '[data-foco="cerrar"], [data-foco="cerrar:panel"]';
      [...document.querySelectorAll<HTMLElement>(destino)].find((x) => x.offsetParent)?.focus({ preventScroll: true });
      if (proximo) mapa.irAMarcador(elegido!);
    },
    soltarMarcador() {
      // Sin marcador elegido, la fila que se abre no queda atada al anterior.
      elegido = undefined;
      dibujar();
    },
    verConcejo(clave) {
      ordenanza = clave;
      ver("concejo");
    },
    verEnMarcha() {
      ver("obras");
      panel.scrollTop = 0;
    },
    asfaltar(barrio) {
      ver("obras");
      empezarAElegir();
      mapa.elegirBarrio(barrio);
    },
    verMarcador(clave, barrio) {
      elegido = clave;
      mapa.elegirBarrio(barrio, false);
      mapa.irAMarcador(clave);
    },
  });

  function cerrarElMes(e: Estado) {
    dejarDeElegir();
    seccion = "reclamos";
    elegido = undefined;
    aplicar(cerrarMes(e));
    panel.scrollTop = 0;
    if (estado?.fin) verResultado();
    else verDiario();
  }

  /** Avisos que valen en cualquier sección. */
  function avisos(e: Estado) {
    const lista: HTMLElement[] = [];
    if (tocaPresupuesto(e)) {
      const limite = e.mes % 12 === 0 ? "Es el último mes: si no se aprueba, se prorroga." : "Hay tiempo hasta diciembre.";
      lista.push(
        crear("p", `Toca aprobar el presupuesto del año que viene. ${limite}`, "estado"),
        boton("Ir al presupuesto", irAlPresupuesto, "", "ir-presupuesto"),
      );
    }
    if (e.prorrogado) {
      lista.push(crear("p", "Presupuesto prorrogado: las tasas quedan congeladas este año.", "estado"));
    }
    if (mensaje) {
      const nota = crear("p", mensaje, "estado");
      nota.role = "status";
      lista.push(nota);
    }
    return lista;
  }

  function contenido(e: Estado, cual: Seccion): HTMLElement {
    if (cual === "obras") return seccionDeObras(e, contexto());
    if (cual === "presupuesto") return seccionDePresupuesto(e, contexto());
    if (cual === "concejo") {
      return seccionDeConcejo(e, ordenanza, {
        elegir(clave) {
          ordenanza = clave;
          mensaje = "";
          dibujar();
        },
        votar(o, compeler) {
          const r = proponerOrdenanza(e, o, compeler);
          if (!r.ok) return aplicar(r);
          const texto = `${r.aprobada ? "Aprobada" : "Rechazada"}: ${recuento(r.aprobada, r.votos)}.`;
          cambiar(r.estado);
          mensaje = texto;
          dibujar();
        },
        aplicar,
        redibujar: dibujar,
      });
    }
    const caja = crear("section", "", `seccion-${cual}`);
    if (cual === "municipio") {
      caja.append(seccionDeMunicipio(e, contexto()));
    } else if (cual === "diario") {
      caja.append(crear("h2", "Diario"));
      caja.append(e.resumen ? tapa(e.resumen) : crear("p", "Todavía no cerraste ningún mes."));
    } else if (cual === "mas") {
      caja.append(
        crear("h2", "Más"),
        boton("Municipio", () => ver("municipio"), "", "mas:municipio"),
        boton("Diario", () => ver("diario"), "", "mas:diario"),
        boton("Acerca del juego", verAcerca, "", "mas:acerca"),
        meses48(e),
        boton("Abandonar partida", abandonar, "secundario", "mas:abandonar"),
      );
    } else {
      const lista = seccionDeReclamos(e, contexto());
      lista.append(botonDeCerrar(e, () => cerrarElMes(e), "cerrar:panel"));
      return lista;
    }
    return caja;
  }

  function dibujarPanel() {
    const e = estado;
    const alto = dibujada === seccion ? panel.scrollTop : 0;
    dibujada = seccion;
    const hijos: HTMLElement[] = [];
    if (aviso) {
      const alerta = crear("p", aviso, "aviso");
      alerta.role = "alert";
      hijos.push(alerta);
    }
    if (!e) {
      hijos.push(campania.pantalla());
    } else if (e.fin) {
      hijos.push(boton("Ver el resultado", verResultado, "principal"), boton("Jugar de nuevo", volverAElegir));
    } else if (seccion) {
      const bajar = boton("", () => ver(undefined), "bajar", "bajar");
      bajar.setAttribute("aria-label", "Volver al mapa");
      bajar.append(icono("bajar", 22));
      hijos.push(bajar, ...avisos(e), contenido(e, seccion));
    }
    const jugando = !!e && !e.fin;
    document.body.toggleAttribute("data-eligiendo", eligiendoCuadras());
    panel.hidden = jugando && !seccion;
    panel.setAttribute("aria-label", jugando && seccion ? SECCIONES[seccion] : "Decisiones");
    panel.replaceChildren(...hijos);
    panel.scrollTop = alto;

    document.body.dataset.juego = e ? (e.fin ? "fin" : "si") : "campania";
    document.body.dataset.panel = panel.hidden ? "no" : !e || (seccion && ANCHAS.includes(seccion)) ? "ancho" : "angosto";
    arriba.replaceChildren(...indicadores(e, abandonar, verAcerca));
    navegacion.replaceChildren(...(jugando ? menu(e, seccion, (s) => ver(s === seccion ? undefined : s)) : []));
    abajo.replaceChildren(
      ...(jugando ? [meses48(e)] : []),
      ...(jugando ? [botonDeCerrar(e, () => cerrarElMes(e))] : []),
    );
  }

  /** Cuánto del mapa tapan el menú y el panel. */
  function ajustarMapa() {
    const m = zonaDelMapa.getBoundingClientRect();
    const tapado = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
    const p = panel.hidden ? undefined : panel.getBoundingClientRect();
    const n = navegacion.getBoundingClientRect();
    if (n.height > n.width) tapado.izquierda = Math.round(n.right - m.left);
    if (p) {
      if (p.width < m.width * 0.9) tapado.izquierda = Math.round(p.right - m.left);
      else tapado.abajo = Math.max(0, Math.round(m.bottom - p.top));
    }
    // En el celular los botones del mapa ocupan la franja de arriba.
    if (window.innerWidth < 1000) tapado.arriba = 54;
    mapa.margenes(tapado);
  }

  function dibujarMapa() {
    const e = estado;
    // El reclamo abierto en el panel también se destaca en el mapa.
    if (e && !e.fin && seccion === "reclamos") {
      const actual = reclamoActual(e, elegido);
      elegido = actual && claveDeReclamo(actual);
    }
    const eligiendo = !!e && !e.fin && eligiendoCuadras();
    mapa.mostrarCuadras(
      e?.cuadras ?? [],
      eligiendo
        ? {
            elegidas: cuadrasElegidas(),
            tocar(c) {
              tocarCuadra(e, c);
              dibujar();
            },
          }
        : undefined,
    );
    // Mientras se eligen cuadras, los marcadores no tapan las calles.
    mapa.mostrarMarcadores(e && !eligiendo ? marcadoresDe(e) : [], elegido, tocarMarcador);
    // Cada mes se acomoda el mapa una vez para que se vean los reclamos.
    if (e && !e.fin && e.mes !== mesEncuadrado) {
      mesEncuadrado = e.mes;
      mapa.encuadrarMarcadores();
    }
  }

  function dibujar() {
    const foco = (document.activeElement as HTMLElement | null)?.dataset.foco;
    dibujarPanel();
    ajustarMapa();
    dibujarMapa();
    if (foco) {
      const destino = document.querySelector<HTMLElement>(`[data-foco="${foco}"]`);
      (destino?.offsetParent ? destino : panel).focus({ preventScroll: true });
    }
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || dialogo.open) return;
    const menuChico = arriba.querySelector<HTMLDetailsElement>("details[open]");
    if (menuChico) {
      menuChico.open = false;
      return;
    }
    if (!estado || estado.fin || !seccion) return;
    const cual = seccion;
    ver(undefined);
    navegacion.querySelector<HTMLElement>(`[data-foco="pestana:${cual}"]`)?.focus();
  });
  window.addEventListener("resize", ajustarMapa);

  dibujar();
  if (estado?.fin) verResultado();
  return {
    elegirBarrio(barrio: string | undefined) {
      barrioElegido = barrio;
      dibujar();
    },
  };
}
