import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { cerrarMes, resolverReclamo } from "../src/core/juego";
import { avanzarReclamos, loResuelveLaObra, plantillaDe } from "../src/core/reclamos";
import { plantillas, type Estado, type Reclamo } from "../src/core/tipos";
import { estadoDe, partida, siempreBarata } from "./ayudas";

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const BARRIOS_DEL_MAPA: string[] = JSON.parse(leer("public/geo/barrios.geojson")).features.map(
  (f: { properties: { nombre: string } }) => f.properties.nombre,
);
const SIN_MAPA = ["Micaela García", "El Amanecer", "Fonavi 34", "Toda la ciudad", "Sector sureste"];
// Los prioritarios y los de barrio son títulos; la reserva, filas de una tabla.
const temas = new Set(
  [...leer("PROBLEMAS-2026.md").matchAll(/^(?:### |\| )(\d+)\./gm)].map((m) => +m[1]),
);
const ZONAS = ["Laguna Don Tomás", "Parque Lineal", "Vías del ferrocarril"];
const clave = (r: { plantillaId: string; barrio: string }) => `${r.plantillaId}|${r.barrio}`;
const deAgenda = plantillas.filter((p) => !p.porTemporal && !p.porCalendario);
const total = deAgenda.reduce((n, p) => n + p.lugares.length, 0);

describe("problemas reales", () => {
  it("cada lugar está en el mapa o se sabe que no tiene ubicación", () => {
    for (const p of plantillas) {
      for (const lugar of p.lugares) {
        expect([...BARRIOS_DEL_MAPA, ...SIN_MAPA, ...ZONAS], `${p.id}: ${lugar}`).toContain(lugar);
      }
    }
  });

  it("cada uno tiene responsable y un tema en PROBLEMAS-2026.md", () => {
    for (const p of plantillas) {
      expect(p.responsable, p.id).toBeTruthy();
      expect(temas, p.id).toContain(p.ref);
    }
  });

  it("lo que no es del municipio solo se emparcha o se gestiona, y las obras no lo borran", () => {
    for (const p of plantillas.filter((x) => x.ajeno)) {
      for (const o of p.opciones) expect(!!o.vuelveEn || !!o.gestion, `${p.id}: ${o.id}`).toBe(true);
      expect(loResuelveLaObra(p.id, [{ obraId: "desague", cuota: 1, cuotasPagadas: 8, terminada: true }])).toBe(false);
    }
  });

  it("los heredados entran en los primeros meses y ninguna tarjeta sale dos veces", () => {
    let e = partida();
    const vistas = new Map<number, string>(e.reclamos.map((r) => [r.id, clave(r)]));
    expect(e.reclamos.filter((r) => plantillaDe(r).heredado)).toHaveLength(
      config.reclamos.heredadosDelPrimerMes,
    );
    while (e.mes <= config.reclamos.ultimoMesDeHeredados) {
      e = estadoDe(cerrarMes(siempreBarata({ ...e, caja: 5000, aprobacion: 60 })));
      for (const r of e.reclamos) {
        if (!r.volvio && deAgenda.includes(plantillaDe(r))) vistas.set(r.id, clave(r));
      }
    }
    expect(e.agenda.filter((t) => t.mes !== undefined)).toHaveLength(0);
    expect(new Set(vistas.values()).size).toBe(vistas.size);
    expect(vistas.size + e.agenda.length).toBe(total);
  });

  it("una gestión puede salir bien o reabrir el reclamo", () => {
    const reclamo: Reclamo = {
      id: 1,
      plantillaId: "saneamiento",
      barrio: "Los Hornos",
      gravedad: "nuevo",
      arreglo: { mesesRestantes: 1, aprobacion: 6, gestion: true },
    };
    const tipos = new Set<string>();
    for (let semilla = 1; semilla <= 40; semilla++) {
      const { reclamos, resueltos, sucesos } = avanzarReclamos([reclamo], semilla);
      if (resueltos) expect(reclamos).toHaveLength(0);
      else expect(reclamos[0].arreglo).toBeUndefined();
      tipos.add(sucesos[0].tipo);
    }
    expect(tipos).toEqual(new Set(["arreglo", "gestionFallida"]));
  });

  it("gestionar deja el reclamo en trámite", () => {
    const base = partida();
    const e: Estado = {
      ...base,
      reclamos: [{ id: 1, plantillaId: "saneamiento", barrio: "Inti Hue", gravedad: "nuevo" }],
    };
    const despues = estadoDe(resolverReclamo(e, 1, "gestionar"));
    expect(despues.reclamos[0].arreglo).toMatchObject({ mesesRestantes: 8, gestion: true });
  });
});
