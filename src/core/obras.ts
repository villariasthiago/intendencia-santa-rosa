import { factorDePrecios } from "./caja";
import { premiarCumplidas } from "./concejo";
import { obras, type Estado, type ObraEnMarcha, type Suceso } from "./tipos";

export function buscarObra(obraId: string) {
  return obras.find((o) => o.id === obraId);
}

export function cuotaDe(obraId: string, mes: number): number {
  const obra = buscarObra(obraId)!;
  return Math.round((obra.costoTotal / obra.cuotas) * factorDePrecios(mes));
}

/** Pone la obra en marcha y da por cumplidas las promesas sobre ella. La cuota queda fija. */
export function ponerEnMarcha(estado: Estado, obraId: string, barrio?: string): Estado {
  const nueva = { obraId, barrio, cuota: cuotaDe(obraId, estado.mes), cuotasPagadas: 0, terminada: false };
  return {
    ...estado,
    obras: [...estado.obras, nueva],
    lealtades: premiarCumplidas(estado, obraId),
    // La promesa cumplida se guarda hasta que se use el voto.
    compromisos: estado.compromisos
      .map((c) => (c.obraId === obraId ? { ...c, cumplido: true } : c))
      .filter((c) => !(c.votado && c.cumplido)),
  };
}

/** Cierre de mes: cada obra en marcha paga una cuota y avanza. */
export function avanzarObras(enMarcha: ObraEnMarcha[]) {
  const sucesos: Suceso[] = [];
  let aprobacion = 0;
  const actualizadas = enMarcha.map((o) => {
    if (o.terminada) return o;
    const obra = buscarObra(o.obraId)!;
    const cuotasPagadas = o.cuotasPagadas + 1;
    const terminada = cuotasPagadas >= obra.cuotas;
    if (terminada) {
      aprobacion += obra.aprobacion;
      const donde = o.barrio ? ` (${o.barrio})` : "";
      const texto = `Se inauguró: ${obra.nombre}${donde}.`;
      sucesos.push({ tipo: "inauguracion", texto, detalle: obra.nombre });
    }
    return { ...o, cuotasPagadas, terminada };
  });
  return { obras: actualizadas, aprobacion, sucesos };
}
