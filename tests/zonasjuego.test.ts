import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ingresos } from "../src/core/caja";
import { reglaDe, votosNecesarios } from "../src/core/concejo";
import { config } from "../src/core/config";
import { puntoDeZona, puntoEnPoligonos } from "../src/core/geo";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, impedimentoDeOrdenanza, iniciarObra, proponerOrdenanza } from "../src/core/juego";
import { plantillas, type Estado } from "../src/core/tipos";
import { marcadoresDe } from "../src/ui/marcadores";
import { estadoDe, partida } from "./ayudas";

const zonas: any[] = JSON.parse(
  readFileSync(new URL("../public/geo/zonas.geojson", import.meta.url), "utf8"),
).features;
const zona = (nombre: string) => zonas.find((f) => f.properties.nombre === nombre).geometry;
const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], aprobacion: 60 });
const DE_ZONA = ["lineal", "esculturas", "paseo", "suelo"];

describe("reclamos de las zonas", () => {
  it("cada uno cae en una zona que existe, con su marcador adentro", () => {
    for (const p of plantillas.filter((x) => DE_ZONA.includes(x.id))) {
      const g = zona(p.lugares[0]);
      for (let semilla = 1; semilla <= 30; semilla++) {
        const punto = puntoDeZona(g, semilla);
        if (g.type.includes("Polygon")) {
          const poligonos = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
          expect(puntoEnPoligonos(punto, poligonos)).toBe(true);
        } else {
          expect(g.coordinates.flat()).toContainEqual(punto);
        }
      }
    }
  });

  it("las obras de zona llevan su marcador ahí", () => {
    const e = estadoDe(iniciarObra(limpio(), "laguna"));
    expect(marcadoresDe(e)[0].barrio).toBe("Laguna Don Tomás");
    expect(e.barrios).not.toContain("Laguna Don Tomás");
  });
});

describe("corredor verde", () => {
  it("espera el convenio de las vías, que se gestiona y puede fallar", () => {
    expect(iniciarObra(limpio(), "corredor").ok).toBe(false);
    const logrados = new Set<boolean>();
    for (let azar = 1; azar <= 40; azar++) {
      const despues = estadoDe(
        cerrarMes({
          ...limpio(),
          azar,
          reclamos: [
            {
              id: 900,
              plantillaId: "suelo",
              barrio: "Vías del ferrocarril",
              gravedad: "nuevo",
              arreglo: { mesesRestantes: 1, aprobacion: 4, gestion: true },
            },
          ],
        }),
      );
      logrados.add(despues.convenioVias!);
      expect(iniciarObra({ ...despues, caja: 5000 }, "corredor").ok).toBe(despues.convenioVias);
    }
    expect(logrados.size).toBe(2);
  });

  it("no traba las partidas guardadas de antes", () => {
    const vieja = limpio();
    delete vieja.convenioVias;
    const cargada = deserializar(serializar(vieja))!;
    expect(cargada).toBeDefined();
    expect(iniciarObra(cargada, "corredor").ok).toBe(true);
    expect(estadoDe(cerrarMes(cargada)).convenioVias).toBeUndefined();
  });
});

describe("concesión en los parques", () => {
  const concesion = { tipo: "concesion" } as const;
  const conVotos = (cuantos: number): Estado => {
    const e = limpio();
    const lealtades = Object.fromEntries(e.concejo.map((c, i) => [c.id, i < cuantos ? 100 : 0]));
    return { ...e, aprobacion: 50, lealtades };
  };

  it("pide dos tercios: con 7 no sale", () => {
    expect(reglaDe(concesion)).toBe("dosTercios");
    expect(votosNecesarios("dosTercios")).toBe(8);
    const con7 = proponerOrdenanza(conVotos(7), concesion, true);
    expect(con7.ok && con7.aprobada).toBe(false);
  });

  it("con 8 sale una sola vez y el canon entra después de la licitación", () => {
    const r = proponerOrdenanza(conVotos(8), concesion, true);
    expect(r.ok && r.aprobada).toBe(true);
    if (!r.ok) return;
    const e = r.estado;
    const desde = e.mes + config.concesion.mesesDeLicitacion;
    expect(e.concesion).toEqual({ desdeMes: desde });
    expect(ingresos(e)).toBe(ingresos(limpio()));
    const { concesion: _, ...sin } = e;
    expect(ingresos({ ...e, mes: desde })).toBeGreaterThan(ingresos({ ...sin, mes: desde } as Estado));
    expect(impedimentoDeOrdenanza(e, concesion)).toBeDefined();
    expect(deserializar(serializar(e))).toEqual(e);
  });
});
