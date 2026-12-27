/**
 * t20-hayd-dominios | efeitos.mjs
 * Transferência de benefícios do domínio para o regente via Efeitos Ativos.
 * Usa os caminhos oficiais do sistema Tormenta20 (system.pericias.*.value,
 * system.attributes.pv/pm.bonus.total, system.modificadores.*, etc).
 */
import { MODULO, obterConstrucoes } from "./catalogo.mjs";
import { aplicarBeneficios, removerBeneficios } from "../sincronia.mjs";
import { plural } from "../plural.mjs";
import { comMestre, oferecerAoMestre } from "../pelo-mestre.mjs";

const ADD = 2;
const OVERRIDE = 5;

/** Recupera o ator regente vinculado ao domínio (ou null). */
export async function obterRegente(dominio) {
  const uuid = dominio.system.regenteUuid;
  if (!uuid) return null;
  try {
    const doc = await fromUuid(uuid);
    return doc instanceof Actor ? doc : null;
  } catch (err) {
    console.debug(`${MODULO} | Regente não encontrado para uuid=${uuid}`, err);
    return null;
  }
}

/** Monta a definição de Efeito Ativo de uma construção instalada. */
function montarEfeitoConstrucao(dominio, entrada, regente) {
  const def = obterConstrucoes(dominio)[entrada.key];
  if (!def?.efeito) return null;

  let changes = foundry.utils.deepClone(def.efeito.changes ?? []);

  // Construções com escolha (ex.: Biblioteca → perícia treinada)
  if (def.efeito.escolha === "pericia") {
    if (!entrada.escolha) return null; // sem escolha configurada, sem efeito
    changes = [{ key: `system.pericias.${entrada.escolha}.treinado`, mode: OVERRIDE, value: "true" }];
  }
  if (def.efeito.escolha === "oficio") {
    if (!entrada.escolha) return null;
    changes = [{ key: `system.pericias.${entrada.escolha}.bonus`, mode: ADD, value: String(def.efeito.bonus ?? 1) }];
  }
  // Estábulo dos Cavalariços: treinado em Cavalgar, ou +2 se já era (pela ficha, sem efeitos)
  if (def.efeito.escolha === "cavalgar") {
    changes = regente?._source?.system?.pericias?.cava?.treinado
      ? [{ key: "system.pericias.cava.bonus", mode: ADD, value: "2" }]
      : [{ key: "system.pericias.cava.treinado", mode: OVERRIDE, value: "true" }];
  }
  if (!changes.length) return null;

  return {
    name: `Domínio: ${def.nome}`,
    img: `modules/${MODULO}/assets/dominio.svg`,
    disabled: false,
    transfer: false,
    description: `<p>${def.beneficio}.${def.efeito.nota ? ` <em>${def.efeito.nota}</em>` : ""}</p><p><em>Benefício concedido pelo domínio ${dominio.name}.</em></p>`,
    changes,
    flags: {
      [MODULO]: { dominioUuid: dominio.uuid, origem: entrada.id },
      tormenta20: { onuse: false }
    }
  };
}

/** Efeito de PM extra de domínio místico (nível²). */
function montarEfeitoMistico(dominio) {
  const pm = dominio.system.pmMistico;
  if (!pm) return null;
  return {
    name: `Domínio Místico: ${dominio.name} (nível ${dominio.system.nivel})`,
    img: `modules/${MODULO}/assets/mistico.svg`,
    disabled: false,
    transfer: false,
    description: `<p>+${pm} pontos de mana (nível do domínio ao quadrado). Recebidos mesmo fora do domínio.</p>`,
    changes: [{ key: "system.attributes.pm.bonus.total", mode: 2, value: String(pm) }],
    flags: {
      [MODULO]: { dominioUuid: dominio.uuid, origem: "mistico" },
      tormenta20: { onuse: false }
    }
  };
}

/**
 * Deixa o regente com os efeitos que o domínio dá agora. `refazer` recria
 * tudo; sem ele, só o que mudou é gravado.
 */
export async function sincronizarEfeitos(dominio, { silencioso = false, refazer = !silencioso } = {}) {
  const regente = await obterRegente(dominio);
  if (!regente) {
    if (!silencioso) ui.notifications.warn("Nenhum regente vinculado ao domínio.");
    return { criados: 0, removidos: 0 };
  }
  const feito = await comMestre(dominio, "sincronizar", [regente], { refazer });
  if (!silencioso && feito && (game.users.activeGM || regente.isOwner)) {
    ui.notifications.info(`Domínio: ${plural(feito.total, "benefício sincronizado", "benefícios sincronizados")} com ${regente.name}.`);
  }
  return feito ?? { criados: 0, removidos: 0 };
}

async function gravar(dominio, { refazer = false }) {
  const regente = await obterRegente(dominio);
  if (!regente) return { criados: 0, removidos: 0, total: 0 };
  const desejados = [];
  for (const entrada of dominio.system.construcoes) {
    if (entrada.efeitoAtivo === false) continue;
    const ef = montarEfeitoConstrucao(dominio, entrada, regente);
    if (ef) desejados.push(ef);
  }
  const mistico = (dominio.system.tipo === "mistico") ? montarEfeitoMistico(dominio) : null;
  if (mistico) desejados.push(mistico);

  const { criados, removidos } = await aplicarBeneficios(regente, "dominioUuid", dominio.uuid, desejados, { refazer });

  console.debug(`${MODULO} | Sincronização de efeitos: ${removidos} removidos, ${criados} criados em ${regente.name}.`);
  return { criados, removidos, total: desejados.length };
}

/** Remove todos os efeitos deste domínio do regente. */
export async function removerEfeitos(dominio) {
  const regente = await obterRegente(dominio);
  if (!regente) return;
  const removidos = await comMestre(dominio, "remover", [regente]) ?? 0;
  if (removidos) ui.notifications.info(`Domínio: ${plural(removidos, "efeito removido", "efeitos removidos")} de ${regente.name}.`);
}

async function remover(dominio) {
  const regente = await obterRegente(dominio);
  return regente ? removerBeneficios(regente, "dominioUuid", dominio.uuid) : 0;
}

oferecerAoMestre(`${MODULO}.dominio`, { sincronizar: gravar, remover });
