/** Panel de juego. Las reglas están en src/core. */
import { cuotas, detalleDeGastos, detalleDeIngresos, gastosFijos, ingresos } from "../core/caja";
import { claveDe } from "../core/concejo";
import { config } from "../core/config";
import { deserializar, serializar } from "../core/guardado";
import {
  cerrarMes,
  iniciarObra,
  nuevaPartida,
  proponerOrdenanza,
  recuento,
  cambiarMantenimiento,
  cambiarMtm,
  derivarReclamo,
  patearReclamo,
  rechazarReclamo,
  resolverReclamo,
} from "../core/juego";
import {
  ajusteDeAreas,
  areas,
  costoDeRebajas,
  montoMovible,
  moverPlata,
  nivelDe,
  pasosDe,
  proyectarArea,
  proyectarTasa,
  proyectoVigente,
  tasas,
} from "../core/areas";
import { factorDePrecios } from "../core/caja";
import { cuotaDe } from "../core/obras";
import { tocaPresupuesto } from "../core/presupuesto";
import { costoDe, plantillaDe, puedeDerivar, puedePatear } from "../core/reclamos";
import {
  obras,
  type Estado,
  type Gobierno,
  type Obra,
  type Reclamo,
  type Resultado,
} from "../core/tipos";
import { crearCampania } from "./campania";
import { ORDENANZAS, seccionDeConcejo } from "./concejo";
import { tapa } from "./diario";
import { boton, crear, fecha, meses, plata } from "./dom";
import { resultado } from "./final";
import type { Mapa } from "./mapa";
import { claveDeReclamo, marcadoresDe, type Marcador } from "./marcadores";

const CLAVE = "intendencia-santa-rosa";
const GRAVEDAD = { nuevo: "Nuevo", grave: "Grave", protesta: "Protesta" };
const PESTANAS = { reclamos: "Reclamos", obras: "Obras", concejo: "Concejo", cuentas: "Presupuesto" };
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

const ORIGEN = {
  hecho: "Hecho informado",
  reclamo: "Reclamo vecinal",
  plan: "Obra anunciada",
  trabajo: "Trabajo municipal informado",
  opinion: "Postura de dos bloques del Concejo",
};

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

  const asumirGobierno = (gobierno: Gobierno) => {
    mesEncuadrado = undefined;
    pestana = "reclamos";
    cambiar(nuevaPartida(mapa.barrios, Math.floor(Math.random() * 2 ** 32), gobierno));
    contenedor.scrollIntoView();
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
    campania.reiniciar();
    cambiar(undefined);
  };

  function tarjeta(e: Estado, r: Reclamo) {
    const p = plantillaDe(r);
    const marcado = elegido === claveDeReclamo(r) ? " elegido" : "";
    const t = crear("article", "", `reclamo ${r.gravedad}${marcado}`);
    t.dataset.reclamo = String(r.id);
    let lugar: HTMLElement;
    if (mapa.barrios.includes(r.barrio)) {
      lugar = boton(`📍 ${r.barrio}`, () => verReclamo(r), "enlace");
      lugar.dataset.foco = `ver:${r.id}`;
    } else {
      lugar = crear("p", `${r.barrio} (sin ubicación en el mapa)`);
    }
    t.append(
      crear("h3", `${p.icono} ${p.titulo}`),
      lugar,
      crear("p", p.descripcion),
      crear("p", `Le toca a: ${p.responsable}.`),
      crear("p", `${ORIGEN[p.base]} en ${p.anio}.`, "origen"),
    );
    if (r.arreglo) {
      const que = r.derivado && r.arreglo.gestion ? "En la Provincia" : "En obra";
      t.append(crear("p", `${que}: falta ${meses(r.arreglo.mesesRestantes)}.`, "estado"));
      return t;
    }
    if (r.volvio) {
      const porque = r.pateado ? "lo habías pateado." : "el parche no aguantó.";
      t.append(crear("p", `Volvió: ${porque}`, "estado"));
    }
    if (r.gravedad !== "nuevo") t.append(crear("p", GRAVEDAD[r.gravedad], "estado"));
    for (const o of p.opciones) {
      const plazo = o.vuelveEn
        ? `parche: vuelve en ${meses(o.vuelveEn)}`
        : o.meses === 0
          ? "en el acto"
          : meses(o.meses) + (o.gestion ? ", puede fallar" : "");
      const efecto = o.aprobacion < 0 ? `−${-o.aprobacion}` : `+${o.aprobacion}`;
      const opcion = boton(
        `${o.texto} · ${plata(costoDe(o, r, e.mes))} · ${efecto} · ${plazo}`,
        () => aplicar(resolverReclamo(e, r.id, o.id)),
      );
      opcion.dataset.foco = `opcion:${r.id}:${o.id}`;
      t.append(opcion);
    }
    t.append(otrasSalidas(e, r));
    return t;
  }

  /** Lo que se puede hacer sin arreglarlo. Cada salida explica qué pasa antes de confirmarla. */
  function otrasSalidas(e: Estado, r: Reclamo) {
    const { rechazar, patear, derivar } = config.salidas;
    const caja = crear("details", "", "salidas");
    caja.append(crear("summary", "Otras salidas"));
    const porMes = config.reclamos.castigo[r.gravedad];
    const empeora = r.gravedad === "protesta" ? "" : " y empeora";
    caja.append(crear("p", `Si no hacés nada: −${porMes} de aprobación por mes${empeora}.`));
    const sumar = (explicacion: string, nombre: string, hacer: () => Resultado) => {
      const b = boton(nombre, () => aplicar(hacer()));
      b.dataset.foco = `salida:${r.id}:${nombre}`;
      caja.append(crear("p", explicacion), b);
    };
    const p = plantillaDe(r);
    const repite = p.porTemporal || p.porCalendario;
    sumar(
      `Rechazar: se cierra sin gastar${repite ? ", aunque puede repetirse" : " y no vuelve"}. ` +
        `Aprobación −${rechazar[r.gravedad]} ahora.`,
      "Rechazar",
      () => rechazarReclamo(e, r.id),
    );
    if (puedePatear(r)) {
      const caro = Math.round((patear.recargo - 1) * 100);
      const peor = r.gravedad === "protesta" ? "" : "más grave y ";
      sumar(
        `Patear: desaparece ${meses(patear.meses)} y vuelve ${peor}${caro}% más caro. Una sola vez.`,
        "Patear",
        () => patearReclamo(e, r.id),
      );
    }
    if (puedeDerivar(r)) {
      sumar(
        `Derivar a la Provincia: gratis, aprobación −${derivar.aprobacion}. A los ` +
          `${meses(derivar.meses)} se resuelve ${derivar.exito * 10} de cada 10 veces; si no, vuelve.`,
        "Derivar",
        () => derivarReclamo(e, r.id),
      );
    }
    return caja;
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
    if ((obra.grande || obra.ciudad) && terminadas.length > 0) return t;
    const cuota = cuotaDe(obra.id, e.mes, e.fondosProvinciales);
    t.append(
      crear("p", `${obra.cuotas} cuotas de ${plata(cuota)}. +${obra.aprobacion} al terminar.`),
    );
    if (obra.cofinanciada && e.fondosProvinciales) {
      t.append(crear("p", "Con fondos provinciales: cuesta menos.", "estado"));
    }
    if (obra.etapas) {
      const tramos = [...obra.etapas.map((x) => x.cuota), obra.cuotas];
      t.append(crear("p", `Rinde por etapas: en las cuotas ${tramos.join(", ")}.`));
    }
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
    if (obra.ciudad) {
      const empezar = boton("Empezar la obra", () => aplicar(iniciarObra(e, obra.id)));
      empezar.dataset.foco = `obra:${obra.id}`;
      const traba = obra.requiereVias && e.convenioVias === false;
      empezar.disabled = !!traba;
      const donde = obra.requiereVias
        ? traba
          ? "Primero hay que conseguir el convenio por el suelo de las vías."
          : "Va en el Parque Lineal."
        : obra.zona
          ? `Va en: ${obra.zona}.`
          : "Es de toda la ciudad.";
      t.append(crear("p", donde), empezar);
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

  function tarjetaDeMantenimiento(e: Estado) {
    const { costo, mesesParaProteger } = config.mantenimiento;
    const t = crear("article", "", "obra");
    const texto = e.mantenimiento ? "Cortar el mantenimiento" : "Activar el mantenimiento";
    const b = boton(texto, () => aplicar(cambiarMantenimiento(e)));
    b.dataset.foco = "mantenimiento";
    const protege = e.mesesDeMantenimiento >= mesesParaProteger;
    const estadoActual = !e.mantenimiento
      ? "Sin mantenimiento."
      : protege
        ? "Activo: ya protege de los temporales."
        : `Activo: protege desde el mes ${mesesParaProteger} seguido (van ${e.mesesDeMantenimiento}).`;
    t.append(
      crear("h3", "🧹 Canales y bombas al día"),
      crear("p", `${plata(Math.round(costo * factorDePrecios(e.mes)))} por mes.`),
      crear("p", estadoActual, "estado"),
      b,
    );
    return t;
  }

  function seccionDeObras(e: Estado) {
    const seccion = crear("section", "", "obras");
    seccion.append(tarjetaDeMantenimiento(e));
    seccion.append(...obras.map((o) => tarjetaDeObra(e, o)));
    return seccion;
  }

  /** De dónde viene la plata y en qué se va. */
  function seccionDeCuentas(e: Estado) {
    const seccion = crear("section", "", "cuentas");
    const lista = (titulo: string, filas: [string, number][]) => {
      const dl = crear("dl");
      for (const [nombre, monto] of filas) {
        if (monto === 0) continue;
        dl.append(crear("dt", nombre), crear("dd", plata(Math.round(monto))));
      }
      seccion.append(crear("h3", titulo), dl);
    };
    const entra = detalleDeIngresos(e);
    const sale = detalleDeGastos(e);
    lista("Entra por mes", [
      ["Tasas municipales", entra.tasas],
      ["Otros ingresos propios", entra.otrosPropios],
      ["Coparticipación y fondos provinciales", entra.provinciales],
      ["Superávit de años anteriores (solo 2028)", entra.superavit],
      ["Total", ingresos(e)],
    ]);
    lista("Sale solo cada mes", [
      ["Personal", sale.personal],
      ["Bienes y servicios", sale.bienesYServicios],
      ["Transferencias y deuda", sale.transferencias],
      ["Canales y bombas", sale.mantenimiento],
      ["Cambios por área", sale.ajusteDeAreas],
      ["Cuotas de obras y préstamos", cuotas(e)],
      ["Total", gastosFijos(e) + cuotas(e)],
    ]);
    const margen = ingresos(e) - gastosFijos(e) - cuotas(e);
    seccion.append(
      crear("p", `Te queda para reclamos y obras: ${plata(margen)} por mes.`, "estado"),
      crear(
        "p",
        "Base: Presupuesto 2027 de Santa Rosa (Ordenanza 7283/2026), dividido por 12. Son montos " +
          "presupuestados, no recaudados, en pesos de 2027. La inflación del juego es ficticia.",
        "origen",
      ),
    );
    if (e.proyecto) seccion.append(resumenDelProyecto(e));
    seccion.append(seccionDeAreas(e), seccionDeTasas(e));
    return seccion;
  }

  let mover = { de: "cultura", a: "obras" };

  const porciento = (nivel: number) => `${nivel > 0 ? "+" : ""}${Math.round(nivel * 100)}%`;

  function seccionDeAreas(e: Estado) {
    const caja = crear("section", "", "areas");
    const proyecto = proyectoVigente(e);
    const hoy = factorDePrecios(e.mes);
    caja.append(
      crear("h3", "Gasto por área, sin personal"),
      crear("p", "Los botones arman el proyecto que se vota de octubre a diciembre y rige desde enero."),
    );
    for (const a of areas) {
      const t = crear("article", "", "obra");
      const ahora = nivelDe(e, a.id);
      t.append(
        crear("h3", a.nombre),
        crear("p", `${plata(Math.round(a.monto * (1 + ahora) * hoy))} por mes (${porciento(ahora)}).`),
      );
      if (!a.fija) {
        const nuevo = proyecto.areas[a.id];
        if (Math.abs(nuevo - ahora) > 0.001) {
          t.append(crear("p", `En el proyecto: ${porciento(nuevo)}.`, "estado"));
        }
        for (const [sentido, nombre] of [[-1, "Recortar 10%"], [1, "Sumar 10%"]] as const) {
          const b = boton(nombre, () => cambiar(proyectarArea(e, a.id, sentido)), "opcion");
          b.dataset.foco = `area:${a.id}:${sentido}`;
          t.append(b);
        }
      }
      caja.append(t);
    }

    const elegir = (cual: "de" | "a", etiqueta: string) => {
      const rotulo = crear("label", etiqueta);
      const selector = crear("select");
      selector.dataset.foco = `mover:${cual}`;
      for (const a of areas.filter((x) => !x.fija)) selector.append(new Option(a.nombre, a.id));
      selector.value = mover[cual];
      selector.addEventListener("change", () => {
        mover = { ...mover, [cual]: selector.value };
        dibujar();
      });
      rotulo.append(selector);
      return rotulo;
    };
    const monto = montoMovible(e, mover.de, mover.a);
    const pasar = boton(
      monto > 0.05 ? `Pasar ${plata(Math.round(monto * hoy))} por mes` : "No se puede pasar plata así",
      () => cambiar(moverPlata(e, mover.de, mover.a)),
    );
    pasar.disabled = monto <= 0.05;
    pasar.dataset.foco = "mover";
    caja.append(
      crear("h3", "Mover plata ahora"),
      crear("p", "Sin cambiar el total lo decidís vos (Presupuesto 2027, art. 6). Borra el proyecto."),
      elegir("de", "Sale de"),
      elegir("a", "Va a"),
      pasar,
    );
    return caja;
  }

  function seccionDeTasas(e: Estado) {
    const caja = crear("section", "", "tasas");
    const proyecto = proyectoVigente(e);
    const hoy = factorDePrecios(e.mes);
    caja.append(crear("h3", "Tasas"), crear("p", "Rebajar pide 7 votos (Ley 1597, art. 111)."));
    for (const t of tasas) {
      const tarjeta = crear("article", "", "obra");
      const ahora = pasosDe(e, t.id);
      const nuevo = proyecto.tasas[t.id];
      const estadoDe = (n: number) =>
        n === 0 ? "se cobra entera" : t.pasos === 1 ? "eliminada" : `${n * 10}% menos`;
      tarjeta.append(
        crear("h3", t.nombre),
        crear("p", `Beneficia a: ${t.beneficia.toLowerCase()}.`),
        crear("p", `${t.pasos === 1 ? "Eliminarla" : "Cada 10%"} cuesta ${plata(Math.round(t.porMes * hoy))} por mes.`),
        crear("p", `Hoy ${estadoDe(ahora)}.`),
      );
      if (nuevo !== ahora) tarjeta.append(crear("p", `En el proyecto: ${estadoDe(nuevo)}.`, "estado"));
      for (const sentido of [1, -1] as const) {
        if (sentido === 1 ? nuevo >= t.pasos : nuevo <= 0) continue;
        const nombre = sentido === 1 ? (t.pasos === 1 ? "Eliminar" : "Bajar 10%") : "Deshacer";
        const b = boton(nombre, () => cambiar(proyectarTasa(e, t.id, sentido)), "opcion");
        b.dataset.foco = `tasa:${t.id}:${sentido}`;
        tarjeta.append(b);
      }
      caja.append(tarjeta);
    }
    const congelado = e.mtmDesde !== undefined;
    const mtm = boton(
      congelado ? "Volver a actualizar el módulo tributario" : "Congelar el módulo tributario",
      () => aplicar(cambiarMtm(e)),
    );
    mtm.dataset.foco = "mtm";
    caja.append(
      crear("p", congelado ? "Módulo congelado: las tasas no siguen la inflación." : "Sin Concejo (Ord. 6985/2023, art. 63 bis)."),
      mtm,
    );
    return caja;
  }

  /** Cómo quedaría el margen si el proyecto rigiera hoy. */
  function resumenDelProyecto(e: Estado) {
    const proyecto = proyectoVigente(e);
    const pasos = Object.fromEntries(tasas.map((t) => [t.id, pasosDe(e, t.id)]));
    const cambio =
      (ajusteDeAreas(e.areas) - ajusteDeAreas(proyecto.areas) -
        (costoDeRebajas(proyecto.tasas) - costoDeRebajas(pasos))) *
      factorDePrecios(e.mes);
    const margen = ingresos(e) - gastosFijos(e) - cuotas(e);
    const caja = crear("div");
    caja.append(
      crear("p", `Con el proyecto te quedarían ${plata(Math.round(margen + cambio))} por mes.`, "estado"),
      boton("Llevarlo al Concejo", () => {
        ordenanza = "presupuesto";
        cambiarPestana("concejo");
        irA(".concejo");
      }),
    );
    return caja;
  }

  function contenidoDePestana(e: Estado) {
    if (pestana === "cuentas") return seccionDeCuentas(e);
    if (pestana === "obras") return seccionDeObras(e);
    if (pestana === "concejo") {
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
      contenedor.append(campania.pantalla());
      return;
    }

    const marcador = crear("p", "", "marcador");
    marcador.append(
      crear("span", `${fecha(e.mes, config.anioDeAsuncion)} · Mes ${e.mes}/${config.mesesDeMandato}`),
      crear("span", `Caja ${plata(e.caja)}`, e.caja < 0 ? "rojo" : ""),
      crear("span", `Aprobación ${e.aprobacion}%`),
    );
    if (e.fin) {
      contenedor.append(marcador, boton("Ver el resultado", verResultado));
      contenedor.append(boton("Jugar de nuevo", volverAElegir));
      return;
    }

    contenedor.append(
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
        crear("p", "Presupuesto prorrogado: las tasas quedan congeladas este año.", "estado"),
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
          if (window.confirm("¿Borrar esta partida?")) volverAElegir();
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
