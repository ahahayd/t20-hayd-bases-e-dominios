/**
 * t20-hayd-bases-e-dominios | janela-de-uso.mjs
 * O sistema oferece um efeito de uso em todas as armas ou nas armas de um
 * nome. Dojo e Ginásio valem só para ataque desarmado e armas naturais: a
 * linha deles sai da janela quando a arma é outra.
 */
const MODULO = "t20-hayd-bases-e-dominios";

const semAcento = (texto) => String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Garra, mordida e afins, ou o ataque desarmado (que o sistema cadastra como arma simples). */
export function ehDesarmadoOuNatural(arma) {
  return arma?.system?.proficiencia === "natural" || semAcento(arma?.name).includes("desarmad");
}

export function esconderLinhas(app, html) {
  const item = app?.item;
  if (item?.type !== "arma" || ehDesarmadoOuNatural(item)) return;
  const raiz = html?.[0] ?? html;
  for (const efeito of item.actor?.effects ?? []) {
    if (!efeito.flags?.[MODULO]?.soDesarmado) continue;
    raiz.querySelector(`input[name="aprs.${efeito.id}.aplica"]`)?.closest("li")?.remove();
  }
}

globalThis.Hooks?.on("renderAbilityUseDialog", esconderLinhas);
