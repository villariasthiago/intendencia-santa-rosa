/** C2: dónde se está parado y qué hace "atrás". */
import { describe, expect, it } from "vitest";
import { sinLugar, volver, type Pantalla } from "../src/ui/navegacion";

const pasos = (desde: Pantalla) => {
  const lista = [desde];
  for (let p = volver(desde); p; p = volver(p)) lista.push(p);
  return lista;
};

describe("atrás", () => {
  it("vuelve de a un paso hasta el mapa", () => {
    expect(pasos({ seccion: "concejo", detalle: "prestamo", sub: "concejales" })).toEqual([
      { seccion: "concejo", detalle: "prestamo", sub: "concejales" },
      { seccion: "concejo", detalle: "prestamo" },
      { seccion: "concejo" },
      {},
    ]);
  });

  it("de lo que está en Gestión se vuelve a Gestión", () => {
    expect(pasos({ seccion: "municipio" })).toEqual([{ seccion: "municipio" }, { seccion: "gestion" }, {}]);
  });

  it("cierra la tarjeta del mapa y en el mapa pelado no hay a dónde", () => {
    expect(volver({ tarjeta: "barrio:Centro" })).toEqual({});
    expect(volver({})).toBeUndefined();
  });
});

describe("reclamos sin lugar en el mapa", () => {
  it("cuenta solo los que faltan decidir", () => {
    const reclamos = [
      { barrio: "Centro" },
      { barrio: "Toda la ciudad" },
      { barrio: "Toda la ciudad", arreglo: {} },
    ];
    expect(sinLugar(reclamos, ["Centro"])).toEqual([reclamos[1]]);
  });
});
