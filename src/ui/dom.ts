/** Ayudas mínimas para armar la pantalla. El texto siempre va con textContent. */
export const plata = (n: number) => `$${n.toLocaleString("es-AR")} M`;
export const bancas = (n: number) => (n === 1 ? "1 banca" : `${n} bancas`);
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
export const fecha = (mes: number, anio: number) =>
  `${MESES[(mes - 1) % 12]} ${anio + Math.floor((mes - 1) / 12)}`;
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

const LARGOS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
export const mesLargo = (mes: number) => LARGOS[(mes - 1) % 12];
