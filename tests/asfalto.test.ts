import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { config } from "../src/core/config";
import { asfaltar, cupoDeCuadras, deTierra, metaDe } from "../src/core/cuadras";
import { deserializar, serializar } from "../src/core/guardado";
import { cerrarMes, iniciarObra, proponerOrdenanza } from "../src/core/juego";
import { obrasTerminadas } from "../src/core/puntaje";
import type { Estado } from "../src/core/tipos";
import { estadoDe, partida } from "./ayudas";

const pedir = (n: number, barrio = "Esperanza", desde = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: `${barrio}-${desde + i}`, barrio }));
const base = (): Estado => ({ ...partida(), caja: 100_000, reclamos: [], pendientes: [], agenda: [] });
const cerrar = (e: Estado) => estadoDe(cerrarMes(e));

describe("asfalto por cuadra", () => {
  it("cobra al confirmar y queda listo al cerrar el mes", () => {
    const e = base();
    const pedida = estadoDe(asfaltar(e, pedir(3)));
    expect(e.caja - pedida.caja).toBe(3 * config.cuadras.costo);
    expect(pedida.cuadras!.every((c) => !c.lista)).toBe(true);
    expect(cerrar(pedida).cuadras!.every((c) => c.lista)).toBe(true);
  });

  it("tiene tope por mes, no repite cuadras y pide caja", () => {
    const e = base();
    expect(asfaltar(e, pedir(config.cuadras.porMes + 1)).ok).toBe(false);
    const llena = estadoDe(asfaltar(e, pedir(config.cuadras.porMes)));
    expect(cupoDeCuadras(llena)).toBe(0);
    expect(cupoDeCuadras(cerrar(llena))).toBe(config.cuadras.porMes);
    expect(asfaltar(cerrar(llena), pedir(1)).ok).toBe(false);
    expect(asfaltar({ ...e, caja: -config.descubiertoMaximo }, pedir(1)).ok).toBe(false);
    expect(asfaltar(e, [{ id: "x", barrio: "Barrio inventado" }]).ok).toBe(false);
  });

  it("suma aprobación cada tantas cuadras y cuenta como obra", () => {
    const e = base();
    const sin = cerrar(e).aprobacion;
    const con = cerrar(estadoDe(asfaltar(e, pedir(config.cuadras.porPuntoDeAprobacion))));
    expect(con.aprobacion).toBe(sin + 1);
    const muchas = pedir(config.cuadras.porObra).map((c) => ({ ...c, lista: true }));
    expect(obrasTerminadas({ ...e, cuadras: muchas })).toBe(1);
  });

  it("al llegar a la parte pedida, cierra los reclamos de tierra de ese barrio y nada más", () => {
    const meta = metaDe("Esperanza");
    const hechas = pedir(meta - 1).map((c) => ({ ...c, lista: true }));
    const e: Estado = {
      ...base(),
      cuadras: hechas,
      reclamos: [
        { id: 1, plantillaId: "tierra", barrio: "Esperanza", gravedad: "nuevo" },
        { id: 2, plantillaId: "tierra", barrio: "El Faro", gravedad: "nuevo" },
      ],
    };
    expect(cerrar(e).reclamos.map((r) => r.id)).toContain(1);
    const completo = cerrar(estadoDe(asfaltar(e, pedir(1, "Esperanza", meta))));
    expect(completo.reclamos.map((r) => r.id)).not.toContain(1);
    expect(completo.reclamos.map((r) => r.id)).toContain(2);
  });

  it("el plan de pavimento ya no se ofrece, pero el que estaba en marcha termina", () => {
    const e = base();
    expect(iniciarObra(e, "pavimento").ok).toBe(false);
    expect(proponerOrdenanza(e, { tipo: "obra", obraId: "pavimento" }, true).ok).toBe(false);
    const vieja: Estado = { ...e, obras: [{ obraId: "pavimento", cuota: 1, cuotasPagadas: 9, terminada: false }] };
    expect(cerrar(deserializar(serializar(vieja))!).obras[0].terminada).toBe(true);
  });

  it("se guarda, y las partidas sin cuadras siguen abriendo", () => {
    const e = estadoDe(asfaltar(base(), pedir(2)));
    expect(deserializar(serializar(e))).toEqual(e);
    expect(deserializar(serializar(base()))!.cuadras).toBeUndefined();
  });

  it("los totales por barrio coinciden con el mapa", () => {
    const { cuadras } = JSON.parse(readFileSync(new URL("../public/maqueta/cuadras.json", import.meta.url), "utf8"));
    const cuenta: Record<string, number> = {};
    for (const c of cuadras) cuenta[c.barrio] = (cuenta[c.barrio] ?? 0) + 1;
    expect(cuenta).toEqual(deTierra);
  });
});
