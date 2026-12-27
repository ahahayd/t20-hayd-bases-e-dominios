/**
 * t20-hayd-bases-e-dominios | sincronia.mjs
 * Grava na ficha dos personagens os benefícios de uma base, domínio ou
 * negócio, mexendo só no que mudou.
 *
 * Cada efeito guarda a assinatura do que foi gravado. Na sincronização
 * automática, o efeito que continua igual fica onde está (com o que o
 * jogador tiver ligado ou desligado nele); só entram os novos e saem os que
 * deixaram de valer. O botão "Sincronizar benefícios" refaz tudo.
 */
import { efeitosParaOSistema } from "./versao.mjs";

const MODULO = "t20-hayd-bases-e-dominios";

/* Uma obra mexe em vários efeitos de vários personagens de uma vez: sem o
 * texto flutuante, o mapa não enche de "+(Base: …)" sobre os tokens.
 * Sempre um objeto novo: o Foundry grava nele de quem é o efeito, e um só
 * objeto para vários personagens trocaria os efeitos entre eles. */
const semTexto = () => ({ animate: false });

/** Uma sincronização de cada vez por personagem: duas ao mesmo tempo duplicariam efeitos. */
const filas = new Map();
function naFila(ator, tarefa) {
  const vez = (filas.get(ator.uuid) ?? Promise.resolve()).catch(() => {}).then(tarefa);
  filas.set(ator.uuid, vez);
  return vez.finally(() => { if (filas.get(ator.uuid) === vez) filas.delete(ator.uuid); });
}

/** Resumo curto (FNV-1a) do conteúdo do efeito. */
export function assinar(dados) {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(dados)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193);
  return (h >>> 0).toString(36);
}

/** O que sai e o que entra para a ficha ficar com exatamente os efeitos `desejados`. */
export function planejar(atuais, desejados, refazer = false) {
  const livres = refazer ? [] : [...atuais];
  const criar = [];
  for (const dados of desejados) {
    const assinatura = dados.flags[MODULO].assinatura;
    const i = livres.findIndex(e => e.flags?.[MODULO]?.assinatura === assinatura);
    if (i < 0) criar.push(dados);
    else livres.splice(i, 1);
  }
  return { criar, apagar: (refazer ? [...atuais] : livres).map(e => e.id) };
}

/* "Ofício" sozinho não é perícia no T20: um bônus nele (homebrews antigos
 * podiam ter) impede a ficha do personagem de abrir. */
const semOficioGenerico = (efeito) => ({
  ...efeito,
  changes: (efeito.changes ?? []).filter(c => !c.key?.startsWith("system.pericias.ofic."))
});

const efeitosDe = (ator, campo, uuid) => ator.effects.filter(e => e.getFlag(MODULO, campo) === uuid);

/**
 * Deixa o ator com os benefícios `efeitos` (formato dos catálogos) da
 * estrutura `uuid`. `campo`: baseUuid, dominioUuid ou negocioUuid. A ficha
 * de outro jogador fica como está (ver pelo-mestre.mjs).
 */
export function aplicarBeneficios(ator, campo, uuid, efeitos, { refazer = false } = {}) {
  const desejados = efeitosParaOSistema(efeitos.map(semOficioGenerico)).map(dados => {
    const copia = foundry.utils.deepClone(dados);
    copia.flags[MODULO].assinatura = assinar(dados);
    return copia;
  });
  if (!ator.isOwner) return Promise.resolve({ criados: 0, removidos: 0, total: 0 });
  return naFila(ator, async () => {
    const { criar, apagar } = planejar(efeitosDe(ator, campo, uuid), desejados, refazer);
    if (apagar.length) await ator.deleteEmbeddedDocuments("ActiveEffect", apagar, semTexto());
    if (criar.length) await ator.createEmbeddedDocuments("ActiveEffect", criar, semTexto());
    return { criados: criar.length, removidos: apagar.length, total: desejados.length };
  });
}

/** Tira do ator todos os benefícios da estrutura. Devolve quantos saíram. */
export async function removerBeneficios(ator, campo, uuid) {
  return (await aplicarBeneficios(ator, campo, uuid, [])).removidos;
}
