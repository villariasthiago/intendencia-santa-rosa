import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, derivarReclamo, patearReclamo, rechazarReclamo } from "../src/core/juego";
import { costoDe, plantillaDe, puedeDerivar, puedePatear } from "../src/core/reclamos";
import { plantillas, type Estado, type Reclamo } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const reclamo = (plantillaId: string, gravedad: Reclamo["gravedad"] = "nuevo"): Reclamo => ({
  id: 900,
  plantillaId,
  barrio: plantillas.find((p) => p.id === plantillaId)!.lugares[0],
  gravedad,
});
const con = (r: Reclamo): Estado => ({
  ...partida(),
  reclamos: [r],
  pendientes: [],
  agenda: [],
  aprobacion: 60,
});
const municipal = reclamo("lineal");
const provincial = plantillas
  .map((p) => reclamo(p.id))
  .find((r) => puedeDerivar(r))!;

describe("rechazar", () => {
  it("se puede con cualquier reclamo aunque no haya plata", () => {
    for (const p of plantillas.filter((x) => !x.sinSalidas)) {
      const r = rechazarReclamo({ ...con(reclamo(p.id)), caja: -100 }, 900);
      expect(r.ok, p.id).toBe(true);
    }
  });

  it("cuesta más cuanto más grave, se anota y no cuenta como resuelto", () => {
    for (const gravedad of ["nuevo", "grave", "protesta"] as const) {
      const e = estadoDe(rechazarReclamo(con(reclamo("lineal", gravedad)), 900));
      expect(e.aprobacion).toBe(60 - config.salidas.rechazar[gravedad]);
      expect(e.reclamosResueltos).toBe(0);
      expect(e.novedades.at(-1)!.tipo).toBe("rechazo");
    }
  });

  it("rechazar un pedido puede convenir frente a dejarlo correr", () => {
    let rechazado = estadoDe(rechazarReclamo(con(municipal), 900));
    let ignorado = con(municipal);
    for (let i = 0; i < 6; i++) {
      rechazado = estadoDe(cerrarMes({ ...rechazado, reclamos: [], pendientes: [] }));
      ignorado = estadoDe(cerrarMes({ ...ignorado, reclamos: ignorado.reclamos.slice(0, 1) }));
    }
    expect(rechazado.aprobacion).toBeGreaterThan(ignorado.aprobacion);
  });

  it("rechazar todo pierde la partida", () => {
    for (let semilla = 1; semilla <= 40; semilla++) {
      let e = partida(semilla);
      while (!e.fin) {
        for (const r of e.reclamos) {
          const rechazado = rechazarReclamo(e, r.id);
          if (rechazado.ok) e = rechazado.estado;
        }
        e = estadoDe(cerrarMes(e));
      }
      expect(e.fin.motivo).toBe("aprobacion");
    }
  });
});

describe("patear", () => {
  it("vuelve a los meses, peor, más caro y solo una vez", () => {
    let e = estadoDe(patearReclamo(con(municipal), 900));
    expect(e.reclamos).toEqual([]);
    expect(deserializar(serializar(e))).toEqual(e);
    for (let i = 0; i < config.salidas.patear.meses; i++) {
      e = estadoDe(cerrarMes({ ...e, reclamos: [] }));
    }
    const vuelto = e.reclamos.find((r) => r.plantillaId === "lineal")!;
    expect(vuelto.gravedad).toBe("grave");
    expect(puedePatear(vuelto)).toBe(false);
    expect(patearReclamo(e, vuelto.id).ok).toBe(false);
    const opcion = plantillaDe(vuelto).opciones[1];
    expect(costoDe(opcion, vuelto, 1)).toBeGreaterThan(
      costoDe(opcion, { ...vuelto, pateado: false }, 1),
    );
  });

  it("no duplica el cronograma gratis", () => {
    expect(puedePatear(reclamo("cloacas-germinal"))).toBe(false);
  });
});

describe("derivar", () => {
  it("no vale para lo municipal ni para lo que regalaría una gestión", () => {
    expect(derivarReclamo(con(municipal), 900).ok).toBe(false);
    expect(puedeDerivar(reclamo("fondos"))).toBe(false);
    expect(puedeDerivar(reclamo("colorado"))).toBe(false);
  });

  it("no cuesta plata, puede fallar y no se repite", () => {
    const resultados = new Set<boolean>();
    for (let azar = 1; azar <= 60; azar++) {
      let e = estadoDe(derivarReclamo({ ...con(provincial), azar }, 900));
      expect(e.caja).toBe(partida().caja);
      for (let i = 0; i < config.salidas.derivar.meses; i++) e = estadoDe(cerrarMes(e));
      const sigue = e.reclamos.find((r) => r.id === 900);
      resultados.add(!sigue);
      if (sigue) expect(puedeDerivar(sigue)).toBe(false);
    }
    expect(resultados.size).toBe(2);
  });
});
