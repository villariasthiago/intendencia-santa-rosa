import { factorDePrecios } from "./caja";
import { premiarCumplidas } from "./concejo";
import { config } from "./config";
import { obras, type Estado, type ObraEnMarcha, type Suceso } from "./tipos";

export function buscarObra(obraId: string) {
  return obras.find((o) => o.id === obraId);
}

export function cuotaDe(obraId: string, mes: number, conFondos = false): number {
  const obra = buscarObra(obraId)!;
  const descuento = conFondos && obra.cofinanciada ? config.fondosProvinciales.descuento : 0;
  return Math.round((obra.costoTotal / obra.cuotas) * (1 - descuento) * factorDePrecios(mes));
}

/** Pone la obra en marcha y da por cumplidas las promesas sobre ella. La cuota queda fija. */
export function ponerEnMarcha(estado: Estado, obraId: string, barrio?: string): Estado {
  const nueva = { obraId, barrio, cuota: cuotaDe(obraId, estado.mes, estado.fondosProvinciales), cuotasPagadas: 0, terminada: false };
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
    const donde = o.barrio ? ` (${o.barrio})` : "";
    const anunciar = (texto: string) =>
      sucesos.push({ tipo: "inauguracion", texto, detalle: obra.nombre });
    const etapa = obra.etapas?.find((e) => e.cuota === cuotasPagadas);
    if (etapa) {
      aprobacion += etapa.aprobacion;
      anunciar(`Se habilitó un tramo: ${obra.nombre}.`);
    }
    if (terminada) {
      // Lo que ya rindió por etapas no se cuenta dos veces.
      aprobacion += obra.aprobacion - (obra.etapas?.reduce((n, e) => n + e.aprobacion, 0) ?? 0);
      anunciar(`Se inauguró: ${obra.nombre}${donde}.`);
    }
    return { ...o, cuotasPagadas, terminada };
  });
  return { obras: actualizadas, aprobacion, sucesos };
}
