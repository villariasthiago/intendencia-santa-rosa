/** La partida: estado, guardado y qué se ve en cada parte de la pantalla. Las reglas están en src/core. */
import { claveDe } from "../core/concejo";
import { deserializar, serializar } from "../core/guardado";
import { cerrarMes, nuevaPartida, proponerOrdenanza, recuento } from "../core/juego";
import { tocaPresupuesto } from "../core/presupuesto";
import type { Estado, Gobierno, Resultado } from "../core/tipos";
import { acercaDelJuego } from "./acerca";
import { crearCampania } from "./campania";
import { botonDeVotar, seccionDeConcejo, type AccionesDeConcejo } from "./concejo";
import { ORDENANZAS } from "./ordenanzas";
import type { Contexto } from "./contexto";
import {
  confirmacionDeCuadras,
  cuadrasElegidas,
  dejarDeElegir,
  eligiendoCuadras,
  empezarAElegir,
  tocarCuadra,
} from "./cuadras";
import { cuotaDe } from "../core/obras";
import { tapa } from "./diario";
import { boton, crear, plata } from "./dom";
import { resultado } from "./final";
import { plantillaDe } from "../core/reclamos";
import { buscarObra } from "../core/obras";
import type { Mapa } from "./mapa";
import { ANCHAS, botonDeCerrar, indicadores, menu, meses48, SECCIONES, type Seccion } from "./marco";
import { claveDeReclamo, marcadoresDe, type Marcador } from "./marcadores";
import { sinLugar, volver, type Pantalla } from "./navegacion";
import { siguienteSinDecidir } from "./linea";
import { abrirObra, abrirPestana, botonDeEmpezar, impedimentoDeObra, seccionDeObras } from "./obras";
import { seccionDeMunicipio } from "./municipio";
import { abrirTasas, accionesDeProyecto, seccionDePresupuesto } from "./presupuesto";
import {
  accesosDeReclamo,
  cerrarMenuDeSalidas,
  confirmar,
  menuAbierto,
  menuDeDecirQueNo,
  reclamoActual,
  seccionDeReclamos,
  soltarDecision,
} from "./reclamos";
import { porUrgencia } from "./decisiones";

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
  // El celular tiene el mapa como pantalla de inicio; la compu, los reclamos al lado del mapa.
  const medio = window.matchMedia("(max-width: 999px)");
  let celu = medio.matches;
  const deInicio = (): Pantalla => (celu ? {} : { seccion: "reclamos" });
  let pantalla = deInicio();
  let dibujada = "";
  /** Dónde quedó cada lista, para volver al mismo lugar. */
  const alturas = new Map<string, number>();
  let ordenanza = claveDe(ORDENANZAS[0]);
  let mensaje = "";
  let mesEncuadrado: number | undefined;

  const tarjeta = crear("div", "", "tarjeta-del-mapa");
  const sobreElMapa = crear("div", "", "aviso-del-mapa");
  zonaDelMapa.parentElement!.append(sobreElMapa, tarjeta);
  const clave = (p: Pantalla) => `${p.seccion}|${p.detalle}|${p.sub}|${p.enMapa}`;
  const cuerpo = () => panel.querySelector<HTMLElement>(".cuerpo");

  // El diario y el final se muestran por encima de todo.
  const dialogo = crear("dialog", "", "ventana");
  document.body.append(dialogo);

  function abrir(contenido: HTMLElement, textoDelBoton: string, alCerrar?: () => void) {
    const cerrar = boton(textoDelBoton, () => {
      dialogo.close();
      alCerrar?.();
      sincronizarAtras();
    }, "principal");
    dialogo.replaceChildren(contenido, cerrar);
    if (!dialogo.open) dialogo.showModal();
    dialogo.scrollTop = 0;
    sincronizarAtras();
  }

  const verDiario = () => abrir(tapa(estado!.resumen!), "Seguir");
  const verResultado = () =>
    abrir(resultado(estado!), "Jugar de nuevo", () => volverAElegir());

  const verAcerca = () => {
    const menuChico = arriba.querySelector<HTMLDetailsElement>("details[open]");
    if (menuChico) menuChico.open = false;
    abrir(acercaDelJuego(), "Volver al juego");
  };

  function ir(nueva: Pantalla) {
    if (nueva.seccion && nueva.seccion !== "obras") barrioParaObra = undefined;
    // Lo elegido se conserva al pasar del mapa a la lista de cuadras y al revés.
    if (nueva.enMapa !== "asfalto" && !(nueva.detalle === "asfalto" && nueva.sub === "lista")) dejarDeElegir();
    soltarDecision();
    pantalla = nueva;
    mensaje = "";
    dibujar();
  }
  const ver = (seccion: Seccion | undefined) => ir({ seccion });

  function atras() {
    // Primero se cierra lo que está encima.
    if (menuAbierto()) {
      cerrarMenuDeSalidas();
      return dibujar();
    }
    ir(volver(pantalla) ?? {});
  }

  // El "atrás" del teléfono: mientras haya algo abierto, queda una entrada de más en el historial.
  let empujada = false;
  let saliendo = false;
  function sincronizarAtras() {
    if (saliendo) return;
    const hay = celu && !!estado && !estado.fin && (dialogo.open || menuAbierto() || !!volver(pantalla));
    if (hay && !empujada) {
      history.pushState({ juego: true }, "");
      empujada = true;
    } else if (!hay && empujada) {
      saliendo = true;
      history.back();
    }
  }
  window.addEventListener("popstate", () => {
    empujada = false;
    if (saliendo) {
      saliendo = false;
      return sincronizarAtras();
    }
    if (dialogo.open) {
      dialogo.close();
      sincronizarAtras();
    } else atras();
  });
  dialogo.addEventListener("cancel", () => setTimeout(sincronizarAtras));

  function mostrarEnPanel(selector: string) {
    panel.querySelector(selector)?.scrollIntoView({ block: "nearest" });
  }

  const reclamoDe = (claveDeMarcador: string) =>
    estado?.reclamos.find((r) => claveDeReclamo(r) === claveDeMarcador);

  /** Abre donde se decide un reclamo o se mira una obra. */
  function abrirMarcador(m: string) {
    const [tipo, id] = m.split(":");
    elegido = m;
    // Lo que ya está en marcha, obra o reclamo resuelto, se ve en Obras.
    const resuelto = !!reclamoDe(m)?.arreglo;
    if (tipo === "obra") abrirObra(estado!, id);
    else if (resuelto) abrirPestana("marcha");
    if (tipo === "obra" || resuelto) ir({ seccion: "obras", ...(celu && tipo === "obra" && { detalle: id }) });
    else ir({ seccion: "reclamos", ...(celu && { detalle: id }) });
    if (tipo === "obra") mostrarEnPanel(`[data-obra="${id}"]`);
    else if (resuelto) mostrarEnPanel(`[data-reclamo="${id}"]`);
    else if (cuerpo()) cuerpo()!.scrollTop = 0;
  }

  function tocarMarcador(m: Marcador) {
    // Eligiendo el barrio de una obra, tocar un marcador elige su barrio.
    if (pantalla.enMapa) return mapa.elegirBarrio(m.barrio, false);
    dejarDeElegir();
    elegido = m.clave;
    mapa.elegirBarrio(m.barrio, false);
    if (!celu) return abrirMarcador(m.clave);
    // En el celular sale una tarjeta chica y el marcador queda a la vista, arriba de ella.
    ir({ tarjeta: m.clave });
    mapa.irAMarcador(m.clave);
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
    pantalla = deInicio();
    dibujada = "";
    alturas.clear();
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
    pantalla = deInicio();
    cambiar(undefined);
  };

  const abandonar = () => {
    if (window.confirm("¿Borrar esta partida?")) volverAElegir();
  };

  const irAlPresupuesto = () => {
    verOrdenanza("presupuesto");
  };

  /** En el celular cada ordenanza tiene su pantalla. */
  function verOrdenanza(clave: string) {
    ordenanza = clave;
    if (celu) ir({ seccion: "concejo", detalle: clave });
    else ver("concejo");
  }

  const accionesDeConcejo = (e: Estado): AccionesDeConcejo => ({
    elegir(clave) {
      mensaje = "";
      if (celu) return verOrdenanza(clave);
      ordenanza = clave;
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
    verConcejales: () => ir({ ...pantalla, sub: "concejales" }),
    armarPresupuesto: () => ver("presupuesto"),
  });

  /** El barrio de "Hacer una obra acá", mientras se sigue en Obras. */
  let barrioParaObra: string | undefined;

  function encuadrarParaElegir() {
    if (barrioParaObra) mapa.elegirBarrio(barrioParaObra);
    else mapa.verCiudad();
  }

  function verTodaLaCiudad() {
    elegido = undefined;
    mapa.verCiudad();
    dibujar();
  }

  /** En compu se elige con el panel al costado; en el celular, con el mapa entero. */
  function elegirEnMapa(que: string) {
    if (celu) ir({ enMapa: que });
    else ver("obras");
    if (que === "asfalto") {
      empezarAElegir();
      dibujar();
    }
  }

  const contexto = (): Contexto => ({
    mapa,
    elegido,
    barrio: barrioElegido,
    celu,
    lugar,
    cambiar,
    aplicar,
    dibujar,
    decidir(r, resultado) {
      if (!resultado.ok) return aplicar(resultado);
      const siguiente = siguienteSinDecidir(estado!.reclamos, resultado.estado.reclamos, r.id);
      const proximo = resultado.estado.reclamos.find((x) => x.id === siguiente);
      elegido = proximo && claveDeReclamo(proximo);
      // En el celular se pasa a la pantalla del que sigue; sin más, a la lista.
      if (celu) pantalla = { seccion: "reclamos", ...(proximo && { detalle: String(proximo.id) }) };
      cambiar(resultado.estado);
      if (cuerpo()) cuerpo()!.scrollTop = 0;
      // El foco sigue al que viene; si no queda ninguno, queda en "Cerrar mes".
      const destino = proximo
        ? `[data-foco="ficha:${proximo.id}"]`
        : '[data-foco="cerrar"], [data-foco="cerrar:panel"]';
      [...document.querySelectorAll<HTMLElement>(destino)].find((x) => x.offsetParent)?.focus({ preventScroll: true });
      if (proximo) mapa.irAMarcador(elegido!);
    },
    detalle: pantalla.detalle,
    abrir(detalle) {
      ir({ seccion: pantalla.seccion, detalle });
    },
    abrirReclamo(r) {
      elegido = claveDeReclamo(r);
      mapa.elegirBarrio(r.barrio, false);
      ir({ seccion: "reclamos", detalle: String(r.id) });
    },
    soltarMarcador() {
      // Sin marcador elegido, la fila que se abre no queda atada al anterior.
      elegido = undefined;
      dibujar();
    },
    verTasa(id) {
      abrirTasas();
      ver("presupuesto");
      document.querySelector(`[data-tasa="${id}"]`)?.scrollIntoView({ block: "center" });
    },
    verConcejo(clave) {
      verOrdenanza(clave);
    },
    verEnMarcha() {
      abrirPestana("marcha");
      ver("obras");
      if (cuerpo()) cuerpo()!.scrollTop = 0;
    },
    asfaltar(barrio) {
      elegirEnMapa("asfalto");
      mapa.elegirBarrio(barrio);
    },
    elegirEnMapa(que) {
      elegirEnMapa(que);
      if (que !== "asfalto") encuadrarParaElegir();
      else if (barrioElegido) mapa.elegirBarrio(barrioElegido);
    },
    encuadrarParaElegir,
    empezarObra(resultado) {
      if (!resultado.ok) return aplicar(resultado);
      abrirPestana("marcha");
      if (celu) pantalla = { seccion: "obras" };
      cambiar(resultado.estado);
      if (cuerpo()) cuerpo()!.scrollTop = 0;
    },
    elegirMarcador(claveDeMarcador, barrio) {
      elegido = claveDeMarcador;
      mapa.elegirBarrio(barrio, false);
      mapa.irAMarcador(claveDeMarcador);
    },
    verMarcador(claveDeMarcador, barrio) {
      elegido = claveDeMarcador;
      mapa.elegirBarrio(barrio, false);
      if (celu) ir({ tarjeta: claveDeMarcador });
      else dibujar();
      mapa.irAMarcador(claveDeMarcador);
    },
  });

  function cerrarElMes(e: Estado) {
    dejarDeElegir();
    pantalla = deInicio();
    alturas.clear();
    elegido = undefined;
    aplicar(cerrarMes(e));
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
      return seccionDeConcejo(e, ordenanza, accionesDeConcejo(e), celu ? pantalla : undefined);
    }
    const caja = crear("section", "", `seccion-${cual}`);
    if (cual === "municipio") {
      caja.append(seccionDeMunicipio(e, contexto()));
    } else if (cual === "diario") {
      caja.append(crear("h2", "Diario"));
      caja.append(e.resumen ? tapa(e.resumen) : crear("p", "Todavía no cerraste ningún mes."));
    } else if (cual === "calendario") {
      caja.append(crear("h2", SECCIONES.calendario), meses48(e));
    } else if (cual === "gestion") {
      caja.append(crear("h2", "Gestión"), ...deGestion());
    } else {
      return seccionDeReclamos(e, contexto());
    }
    return caja;
  }

  function deGestion() {
    const fila = (titulo: string, detalle: string, foco: string, tocar: () => void) => {
      const b = boton("", tocar, "fila-de-lista", `gestion:${foco}`);
      b.append(crear("strong", titulo), crear("span", detalle));
      return b;
    };
    return [
      fila("Presupuesto y tasas", "Lo que entra, lo que sale y cuánto cobrás", "presupuesto", () => ver("presupuesto")),
      fila("Municipio", "Secretarías, cargos y empleados", "municipio", () => ver("municipio")),
      fila("Diario", "El último resumen del mes", "diario", () => ver("diario")),
      fila("Calendario del mandato", "Temporales, presupuesto, obras y elección", "calendario", () => ver("calendario")),
      fila("Acerca del juego", "Qué es real y qué es ficticio", "acerca", verAcerca),
      fila("Abandonar partida", "Borra esta partida", "abandonar", abandonar),
    ];
  }

  /** Arriba del panel, para volver un paso; y abajo, fijo, el botón principal. */
  function marcoDePanel(e: Estado, contenidoDelCuerpo: HTMLElement[]) {
    const hijos: HTMLElement[] = [];
    const faltan = porUrgencia(e.reclamos);
    const reclamo =
      celu && pantalla.seccion === "reclamos" ? faltan.find((r) => String(r.id) === pantalla.detalle) : undefined;
    const antes = volver(pantalla);
    if (celu && antes?.enMapa) {
      const fila = crear("div", "", "fila-volver");
      fila.append(boton("‹ Mapa", atras, "enlace volver", "volver"));
      hijos.push(fila);
    } else if (celu && antes?.seccion) {
      const fila = crear("div", "", "fila-volver");
      fila.append(boton(pantalla.sub ? "‹ Volver" : `‹ ${SECCIONES[antes.seccion]}`, atras, "enlace volver", "volver"));
      if (reclamo) {
        fila.append(crear("span", `${faltan.indexOf(reclamo) + 1} de ${faltan.length}`, "suave"), ...accesosDeReclamo(reclamo, contexto()));
      }
      hijos.push(fila);
    }
    const caja = crear("div", "", "cuerpo");
    caja.append(...contenidoDelCuerpo);
    hijos.push(caja);
    // El botón principal de una ordenanza o de un proyecto, también fijo.
    const principal =
      !celu || pantalla.sub
        ? undefined
        : pantalla.seccion === "concejo" && pantalla.detalle
          ? botonDeVotar(e, pantalla.detalle, accionesDeConcejo(e))
          : pantalla.seccion === "presupuesto"
            ? accionesDeProyecto(e, contexto())
            : undefined;
    if (principal) {
      const pie = crear("div", "", "pie-fijo");
      pie.append(principal);
      hijos.push(pie);
    }
    if (celu && pantalla.seccion === "reclamos") {
      const pie = crear("div", "", "pie-fijo");
      pie.append(reclamo ? confirmar(e, reclamo, contexto()) : botonDeCerrar(e, () => cerrarElMes(e), "cerrar:panel"));
      hijos.push(pie);
      const menuDeNo = menuDeDecirQueNo(e, contexto());
      if (menuDeNo) hijos.push(menuDeNo);
    }
    return hijos;
  }

  function dibujarPanel() {
    const e = estado;
    if (celu && pantalla.seccion === "reclamos" && pantalla.detalle &&
      !e?.reclamos.some((r) => String(r.id) === pantalla.detalle && !r.arreglo)) {
      pantalla = { seccion: "reclamos" };
    }
    const antes = cuerpo()?.scrollTop ?? 0;
    alturas.set(dibujada, antes);
    const ahora = clave(pantalla);
    // Al volver a una lista, queda donde estaba; un detalle se abre desde arriba.
    const alto = ahora === dibujada ? antes : pantalla.detalle ? 0 : (alturas.get(ahora) ?? 0);
    dibujada = ahora;
    const alertas: HTMLElement[] = [];
    if (aviso) {
      const alerta = crear("p", aviso, "aviso");
      alerta.role = "alert";
      alertas.push(alerta);
    }
    let hijos: HTMLElement[] = [];
    const enCurso = (contenidoDelCuerpo: HTMLElement[]) => {
      const caja = crear("div", "", "cuerpo");
      caja.append(...alertas, ...contenidoDelCuerpo);
      return [caja];
    };
    if (!e) {
      hijos = enCurso([campania.pantalla()]);
    } else if (e.fin) {
      hijos = enCurso([boton("Ver el resultado", verResultado, "principal"), boton("Jugar de nuevo", volverAElegir)]);
    } else if (pantalla.seccion) {
      hijos = marcoDePanel(e, [...alertas, ...avisos(e), contenido(e, pantalla.seccion)]);
    }
    const jugando = !!e && !e.fin;
    const seccion = pantalla.seccion;
    panel.hidden = jugando && !seccion;
    panel.setAttribute("aria-label", jugando && seccion ? SECCIONES[seccion] : "Decisiones");
    panel.replaceChildren(...hijos);
    if (cuerpo()) cuerpo()!.scrollTop = alto;
    // En el celular una sección ocupa todo: el mapa de atrás no se toca ni se lee.
    zonaDelMapa.inert = celu && !panel.hidden;

    document.body.dataset.juego = e ? (e.fin ? "fin" : "si") : "campania";
    document.body.dataset.panel = panel.hidden ? "no" : !e || (seccion && ANCHAS.includes(seccion)) ? "ancho" : "angosto";
    arriba.replaceChildren(...indicadores(e, abandonar, verAcerca, () => ver("presupuesto")));
    navegacion.replaceChildren(
      ...(jugando ? menu(e, pantalla.enMapa ? "obras" : seccion, celu, (s) => {
        // Tocar "Mapa" estando en el mapa libre lo aleja.
        if (celu && !s && !pantalla.seccion && !pantalla.enMapa && !pantalla.tarjeta) return verTodaLaCiudad();
        ver(!celu && s === seccion ? undefined : s);
      }) : []),
    );
    abajo.replaceChildren(
      ...(jugando ? [meses48(e), botonDeCerrar(e, () => cerrarElMes(e))] : []),
    );
    dibujarSobreElMapa(jugando ? e : undefined);
  }

  /** La tarjeta de lo que se tocó o se está eligiendo, y los avisos de arriba del mapa. */
  function dibujarSobreElMapa(e: Estado | undefined) {
    const enElMapa = celu && !!e && !pantalla.seccion;
    const arribaDelMapa: HTMLElement[] = [];
    let abajoDelMapa: HTMLElement[] | undefined;
    if (enElMapa && pantalla.enMapa) {
      const obra = buscarObra(pantalla.enMapa);
      const consigna = crear("div", "", "consigna");
      const salir = boton("✕", atras, "cerrar-tarjeta", "cancelar");
      salir.setAttribute("aria-label", "Cancelar y volver a Obras");
      consigna.append(crear("p", obra ? `${obra.nombre}. Tocá el barrio.` : "Tocá las cuadras de tierra, en naranja."), salir);
      arribaDelMapa.push(consigna);
      abajoDelMapa = tarjetaDeElegir(e, pantalla.enMapa);
    } else if (enElMapa) {
      const sueltos = sinLugar(e.reclamos, [...mapa.barrios, ...mapa.zonas]).length;
      if (sueltos) {
        const texto = `${sueltos} ${sueltos === 1 ? "reclamo" : "reclamos"} de toda la ciudad`;
        arribaDelMapa.push(boton(texto, () => ver("reclamos"), "principal", "sin-lugar"));
      }
      if (pantalla.tarjeta) abajoDelMapa = armarTarjeta(e, pantalla.tarjeta);
      else arribaDelMapa.push(boton("Ver toda la ciudad", verTodaLaCiudad, "ver-ciudad", "ver-ciudad"));
    }
    // Sobre el mapa no está el panel: el motivo de un error se dice en la tarjeta.
    if (abajoDelMapa && aviso) {
      const alerta = crear("p", aviso, "aviso");
      alerta.role = "alert";
      abajoDelMapa.unshift(alerta);
    }
    sobreElMapa.replaceChildren(...arribaDelMapa);
    tarjeta.replaceChildren(...(abajoDelMapa ?? []));
    tarjeta.hidden = !abajoDelMapa;
    document.body.toggleAttribute("data-tarjeta", !!abajoDelMapa);
  }

  function tarjetaDeElegir(e: Estado, que: string): HTMLElement[] {
    const verLista = boton("Ver lista", () => ir({ seccion: "obras", detalle: que, sub: "lista" }), "", "ver-lista");
    const obra = buscarObra(que);
    if (!obra) return [...confirmacionDeCuadras(e, contexto()), verLista];
    const motivo = impedimentoDeObra(e, obra, barrioElegido);
    return [
      crear("h2", barrioElegido ?? obra.nombre),
      crear("p", `${obra.cuotas} cuotas de ${plata(cuotaDe(obra.id, e.mes, e.fondosProvinciales))}. +${obra.aprobacion} aprobación.`),
      ...(motivo && barrioElegido ? [crear("p", motivo, "aviso")] : []),
      verLista,
      botonDeEmpezar(e, obra, contexto()),
    ];
  }

  function armarTarjeta(e: Estado, que: string): HTMLElement[] | undefined {
    const [tipo, id, barrio] = que.split(":");
    let titulo: string;
    let detalle = "";
    let texto: string;
    let hacer: () => void;
    if (tipo === "barrio") {
      titulo = id;
      texto = "Hacer una obra acá";
      hacer = () => {
        barrioElegido = id;
        barrioParaObra = id;
        ver("obras");
      };
    } else if (tipo === "obra") {
      const obra = buscarObra(id);
      if (!obra) return;
      titulo = obra.nombre;
      detalle = barrio;
      texto = "Ver la obra";
      hacer = () => abrirMarcador(que);
    } else {
      const r = e.reclamos.find((x) => claveDeReclamo(x) === que);
      if (!r) return;
      titulo = plantillaDe(r).titulo;
      detalle = `${r.barrio}. Le toca a ${plantillaDe(r).responsable}.`;
      texto = r.arreglo ? "Ver la obra" : "Resolver";
      hacer = () => abrirMarcador(que);
    }
    const cabeza = crear("div", "", "cabeza");
    const nombre = crear("div");
    nombre.append(crear("h2", titulo), crear("p", detalle, "suave"));
    const cerrar = boton("✕", () => ir({}), "cerrar-tarjeta", "tarjeta:cerrar");
    cerrar.setAttribute("aria-label", "Cerrar");
    cabeza.append(nombre, cerrar);
    return [cabeza, boton(texto, hacer, "principal", "tarjeta:abrir")];
  }

  /** Cuánto del mapa tapan el menú y el panel. */
  function ajustarMapa() {
    const m = zonaDelMapa.getBoundingClientRect();
    const tapado = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
    if (celu) {
      // El mapa se encuadra con toda la pantalla: las secciones no cuentan, solo lo que va encima.
      tapado.arriba = 54;
      const encima = tarjeta.hidden ? undefined : tarjeta;
      if (encima) {
        const p = encima.getBoundingClientRect();
        if (p.width < m.width * 0.75) tapado.izquierda = Math.round(p.right - m.left);
        else tapado.abajo = Math.max(0, Math.round(m.bottom - p.top));
      }
    } else {
      const p = panel.hidden ? undefined : panel.getBoundingClientRect();
      const n = navegacion.getBoundingClientRect();
      if (n.height > n.width) tapado.izquierda = Math.round(n.right - m.left);
      if (p) {
        if (p.width < m.width * 0.9) tapado.izquierda = Math.round(p.right - m.left);
        else tapado.abajo = Math.max(0, Math.round(m.bottom - p.top));
      }
    }
    mapa.margenes(tapado);
  }

  function dibujarMapa() {
    const e = estado;
    // El reclamo abierto en el panel también se destaca en el mapa.
    if (e && !e.fin && pantalla.seccion === "reclamos" && !celu) {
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
    // Eligiendo barrio en el celular, tampoco: taparían su nombre.
    const ocultos = eligiendo || !!pantalla.enMapa;
    mapa.mostrarMarcadores(e && !ocultos ? marcadoresDe(e) : [], elegido, tocarMarcador);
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
    sincronizarAtras();
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || dialogo.open) return;
    const menuChico = arriba.querySelector<HTMLDetailsElement>("details[open]");
    if (menuChico) {
      menuChico.open = false;
      return;
    }
    if (!estado || estado.fin || !volver(pantalla)) return;
    const cual = pantalla.seccion;
    atras();
    if (!pantalla.seccion) navegacion.querySelector<HTMLElement>(`[data-foco="pestana:${cual ?? "mapa"}"]`)?.focus();
  });
  window.addEventListener("resize", ajustarMapa);
  medio.addEventListener("change", () => {
    celu = medio.matches;
    // Al agrandar la ventana vuelve el panel al costado; al achicarla, se sigue donde estaba.
    if (!celu && !pantalla.seccion) pantalla = { seccion: "reclamos" };
    if (!celu && (pantalla.seccion === "gestion" || pantalla.seccion === "calendario")) pantalla = { seccion: "reclamos" };
    dibujar();
  });

  dibujar();
  if (estado?.fin) verResultado();
  return {
    elegirBarrio(barrio: string | undefined, tocado?: boolean) {
      barrioElegido = barrio;
      // Un toque en el mapa del celular abre la tarjeta del barrio.
      if (tocado && celu && estado && !estado.fin && !pantalla.seccion && !pantalla.enMapa) {
        elegido = undefined;
        pantalla = barrio ? { tarjeta: `barrio:${barrio}` } : {};
      }
      dibujar();
    },
  };
}
