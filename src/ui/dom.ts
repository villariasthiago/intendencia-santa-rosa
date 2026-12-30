/** Ayudas mínimas para armar la pantalla. El texto siempre va con textContent. */
export const plata = (n: number) => `$${n.toLocaleString("es-AR")} M`;
export const bancas = (n: number) => (n === 1 ? "1 banca" : `${n} bancas`);
export const meses = (n: number) => (n === 1 ? "1 mes" : `${n} meses`);

export function crear<K extends keyof HTMLElementTagNameMap>(
  etiqueta: K,
  texto = "",
  clase = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(etiqueta);
  e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

export function boton(texto: string, alTocar: () => void, clase = "", foco = "") {
  const b = crear("button", texto, clase);
  b.type = "button";
  if (foco) b.dataset.foco = foco;
  b.addEventListener("click", alTocar);
  return b;
}
