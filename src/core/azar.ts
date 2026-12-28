/** Azar repetible (mulberry32). Devuelve un número en [0, 1) y la semilla siguiente. */
export function azar(semilla: number): [number, number] {
  const siguiente = (semilla + 0x6d2b79f5) >>> 0;
  let t = Math.imul(siguiente ^ (siguiente >>> 15), siguiente | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, siguiente];
}
