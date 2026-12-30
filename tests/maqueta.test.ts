import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { puntoEnPoligonos, type Punto } from "../src/core/geo";
import { plantar } from "../src/maqueta/arboles";
import { controlar } from "../src/maqueta/control";
import {
  abrirSector,
  compactarEdificios,
  porSectores,
  superficie,
} from "../src/maqueta/edificios";
import { anchoDe, armarEntorno, superficieDe, unirPorNombre } from "../src/maqueta/entorno";
import { sectorDe, sectoresEn, ZONA } from "../src/maqueta/zona";

/** Cuadrado de `lado` metros, aproximado, en el centro de Santa Rosa. */
function cuadrado(lado: number, x = -64.29, y = -36.62): Punto[] {
  const dy = lado / 111_320;
  const dx = dy / Math.cos((y * Math.PI) / 180);
  return [[x, y], [x + dx, y], [x + dx, y + dy], [x, y + dy], [x, y]];
}
const edificio = (lado: number, properties = {}) => ({
  properties,
  geometry: { type: "Polygon", coordinates: [cuadrado(lado)] },
});

describe("maqueta 3D", () => {
  it("mide superficies en metros", () => {
    expect(superficie(cuadrado(10))).toBeGreaterThan(98);
    expect(superficie(cuadrado(10))).toBeLessThan(102);
  });

  it("respeta la altura informada y completa la que falta", () => {
    const { edificios, conAltura } = compactarEdificios([
      edificio(10, { height: 21 }),
      edificio(10, { num_floors: 4 }),
      edificio(10, { height: null, num_floors: null }),
      edificio(2),
    ]);
    expect(edificios.map((e) => e.properties.h).slice(0, 2)).toEqual([21, 12]);
    expect(edificios[2].properties.h).toBeGreaterThan(2);
    expect(edificios[2].properties.h).toBeLessThan(5);
    expect(edificios).toHaveLength(3); // el de 2 m de lado se descarta
    expect(conAltura).toBe(2);
  });

  it("comprime y abre un sector sin mover las casas", () => {
    const { edificios } = compactarEdificios([edificio(10), edificio(14)]);
    const [[sector, compactos]] = porSectores(edificios);
    const abiertos = abrirSector(sector, compactos);
    expect(abiertos).toHaveLength(2);
    abiertos.forEach((e, i) => {
      expect(e.properties).toEqual(edificios[i].properties);
      e.geometry.coordinates[0].forEach(([x, y], j) => {
        expect(x).toBeCloseTo(edificios[i].geometry.coordinates[0][j][0], 6);
        expect(y).toBeCloseTo(edificios[i].geometry.coordinates[0][j][1], 6);
      });
    });
  });

  it("ubica bien una casa que asoma por el borde de la zona", () => {
    const borde = {
      properties: {},
      geometry: { type: "Polygon", coordinates: [cuadrado(10, ZONA[0] - 0.0001, -36.66)] },
    };
    const { edificios } = compactarEdificios([borde]);
    const [[sector, compactos]] = porSectores(edificios);
    expect(sector.startsWith("-1-")).toBe(true);
    const [x, y] = abrirSector(sector, compactos)[0].geometry.coordinates[0][0];
    expect(x).toBeCloseTo(ZONA[0] - 0.0001, 6);
    expect(y).toBeCloseTo(-36.66, 6);
  });

  it("carga los sectores visibles, del más cercano al más lejano", () => {
    const cerca = sectorDe(-64.29, -36.62);
    const medio = sectorDe(-64.27, -36.62);
    const lejos = sectorDe(-64.25, -36.66);
    const existentes = new Set([lejos, medio, cerca]);
    expect(sectoresEn([-64.3, -36.63, -64.265, -36.61], [-64.29, -36.62], existentes)).toEqual([
      cerca,
      medio,
    ]);
  });

  it("distingue tierra, pavimento y sin dato", () => {
    expect(superficieDe({ surface: "unpaved" })).toBe("tierra");
    expect(superficieDe({ surface: "compacted" })).toBe("tierra");
    expect(superficieDe({ surface: "asphalt" })).toBe("firme");
    expect(superficieDe({ surface: "grass_paver" })).toBe("firme");
    expect(superficieDe({})).toBeUndefined();
  });

  it("no dibuja cada mano de una avenida con el ancho de toda la avenida", () => {
    const mano = anchoDe({ highway: "trunk", oneway: "yes" });
    expect(mano).toBeLessThan(anchoDe({ highway: "trunk" }));
    expect(anchoDe({ highway: "primary", lanes: "4" })).toBeCloseTo(13.2);
  });

  it("une los tramos de una calle para que entre el nombre", () => {
    const tramo = (n: string, ...lons: number[]) => ({
      type: "way",
      tags: { highway: "residential", name: n },
      geometry: lons.map((lon) => ({ lat: -36.62, lon })),
    });
    const { calles } = armarEntorno([
      tramo("A", -64.29, -64.28),
      tramo("A", -64.27, -64.28), // al revés
      tramo("A", -64.25, -64.24), // separado
      tramo("B", -64.29, -64.3),
    ]);
    const unidas = unirPorNombre(calles);
    expect(unidas.map((u) => u.nombre)).toEqual(["A", "A", "B"]);
    expect(unidas[0].linea.map((p) => p[0])).toEqual([-64.29, -64.28, -64.27]);
  });

  it("la zona descargada no corta ningún barrio y avisa si uno queda vacío", () => {
    const ruta = new URL("../public/geo/barrios.geojson", import.meta.url);
    const barrios = JSON.parse(readFileSync(ruta, "utf8")).features.map((f: any) => ({
      nombre: f.properties.nombre,
      poligonos:
        f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
    }));
    const { edificios } = compactarEdificios([edificio(10)]);
    const control = controlar(barrios, edificios, []);
    expect(control.filter((c) => c.cortado)).toEqual([]);
    expect(control.filter((c) => c.casas > 0).map((c) => c.barrio)).toEqual(["Centro"]);
  });

  it("planta siempre los mismos árboles, dentro del verde y fuera del agua", () => {
    const verde = [cuadrado(100)];
    const agua = [cuadrado(50)];
    const a = plantar([verde], [agua], 100, 500);
    expect(a).toEqual(plantar([verde], [agua], 100, 500));
    expect(a.cantidad).toBeGreaterThan(20);
    for (const p of a.piezas.filter((x) => x.properties.p === "tronco")) {
      const [x0, y0] = p.geometry.coordinates[0][0];
      const [x2, y2] = p.geometry.coordinates[0][2];
      const centro: Punto = [(x0 + x2) / 2, (y0 + y2) / 2];
      expect(puntoEnPoligonos(centro, [verde])).toBe(true);
      expect(puntoEnPoligonos(centro, [agua])).toBe(false);
    }
  });
});
