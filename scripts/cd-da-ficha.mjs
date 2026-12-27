/**
 * O Tormenta20 usa o bônus de "CD de habilidades" (system.attributes.cd) só nas
 * ameaças: a CD das magias e dos poderes de um personagem é refeita do zero, e o
 * bônus de um benefício ou de um item aparecia na ficha, mas não no cartão.
 *
 * O T20 Hayd Itens e o T20 Hayd Bases e Domínios têm este mesmo arquivo; quem
 * carregar primeiro corrige, e o outro não soma de novo.
 */

/** Quanto a CD da ficha tem além de 10 + metade do nível. */
export function bonusDeCd(sistema) {
  const base = 10 + Math.floor((Number(sistema?.attributes?.nivel?.value) || 0) / 2);
  return (Number(sistema?.attributes?.cd) || base) - base;
}

export function somarCdDaFicha(modelos) {
  for (const Modelo of Object.values(modelos ?? {})) {
    // O método costuma ser herdado: corrige onde ele foi escrito, uma vez só.
    let dono = Modelo?.prototype;
    while (dono && !Object.hasOwn(dono, "prepareFinalAttributes")) dono = Object.getPrototypeOf(dono);
    const original = dono?.prepareFinalAttributes;
    if (typeof original !== "function" || original.haydCdDaFicha) continue;
    dono.prepareFinalAttributes = function (...args) {
      const saida = original.apply(this, args);
      const ator = this.parent?.parent;
      if (ator?.type === "character" && this.resistencia?.txt && this.resistencia.atributo) {
        this.resistencia.cd += bonusDeCd(ator.system);
      }
      return saida;
    };
    dono.prepareFinalAttributes.haydCdDaFicha = true;
  }
}
