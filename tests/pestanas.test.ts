/** C4: cada obra en una sola pestaña y barrio solo donde hace falta. */
import { describe, expect, it } from "vitest";
import { asfaltar } from "../src/core/cuadras";
import { iniciarObra } from "../src/core/juego";
import { obras, type Estado } from "../src/core/tipos";
import { volver } from "../src/ui/navegacion";
import { cuantasEnMarcha, pestanaDe, pideBarrio, PESTANAS } from "../src/ui/pestanas";
import { estadoDe, partida } from "./ayudas";

const limpio = (): Estado => ({ ...partida(), reclamos: [], pendientes: [], caja: 9000 });

describe("pestañas de Obras", () => {
  it("cada obra está en una sola pestaña, y si arranca pasa a En marcha", () => {
    const e = limpio();
    for (const o of obras) expect(Object.keys(PESTANAS)).toContain(pestanaDe(e, o));
    const playon = obras.find((o) => o.id === "playon")!;
    expect(pestanaDe(e, playon)).toBe("barrio");
    const andando = estadoDe(iniciarObra(e, "playon", "Sur"));
    expect(pestanaDe(andando, playon)).toBe("marcha");
    expect(cuantasEnMarcha(andando)).toBe(1);
  });

  it("ninguna obra de la ciudad pide barrio", () => {
    const e = limpio();
    for (const o of obras.filter((x) => pestanaDe(e, x) === "ciudad")) expect(pideBarrio(o), o.id).toBe(false);
    expect(obras.filter(pideBarrio).map((o) => o.id)).toEqual(["cordon", "sum", "playon", "garita"]);
  });

  it("asfaltar no pide barrio elegido y las cuadras pedidas cuentan en En marcha", () => {
    const e = estadoDe(asfaltar(limpio(), [{ id: "c1", barrio: "Esperanza" }, { id: "c2", barrio: "Esperanza" }]));
    expect(cuantasEnMarcha(e)).toBe(1);
  });

  it("atrás, desde la lista vuelve al mapa de elegir y de ahí a Obras", () => {
    const lista = { seccion: "obras" as const, detalle: "playon", sub: "lista" };
    expect(volver(lista)).toEqual({ enMapa: "playon" });
    expect(volver({ enMapa: "playon" })).toEqual({ seccion: "obras" });
  });
});
