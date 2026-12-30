/** Todo el casco urbano, con margen para no cortar ningún barrio: oeste, sur, este, norte. */
export const ZONA = [-64.35, -36.67, -64.244, -36.568] as const;

/** Los edificios se guardan en sectores de unos 1,3 km de lado: se carga solo lo que se mira. */
export const LADO = { x: 0.015, y: 0.012 };

export function sectorDe(lon: number, lat: number): string {
  return `${Math.floor((lon - ZONA[0]) / LADO.x)}-${Math.floor((lat - ZONA[1]) / LADO.y)}`;
}

/** Esquina sudoeste del sector. */
export function origenDe(sector: string): [number, number] {
  // Un edificio que asoma fuera de la zona da un número negativo: "-1-0".
  const [, i, j] = sector.match(/^(-?\d+)-(-?\d+)$/)!.map(Number);
  return [ZONA[0] + i * LADO.x, ZONA[1] + j * LADO.y];
}

/** Los sectores que toca un rectángulo, del más cercano al más lejano del centro. */
export function sectoresEn(
  [oeste, sur, este, norte]: [number, number, number, number],
  [x, y]: [number, number],
  existentes: ReadonlySet<string>,
): string[] {
  const lejania = (s: string) => {
    const [ox, oy] = origenDe(s);
    return Math.hypot((ox + LADO.x / 2 - x) * 0.8, oy + LADO.y / 2 - y);
  };
  return [...existentes]
    .filter((s) => {
      const [ox, oy] = origenDe(s);
      return ox < este && ox + LADO.x > oeste && oy < norte && oy + LADO.y > sur;
    })
    .sort((a, b) => lejania(a) - lejania(b));
}
