/**
 * t20-hayd-bases-e-dominios | negocios/efeitos.mjs
 * Distribui os benefícios dos ativos do negócio para o dono e o grupo
 * (frequentadores) via Efeitos Ativos, com os mesmos caminhos e o mesmo
 * formato de efeitos de uso das Bases.
 */
import { MODULO, TIPO_NEGOCIO, MODOS_EFEITO, obterAtivos, tipoConjurador, labelPericia } from "./catalogo.mjs";
import { obterMorador } from "../bases/efeitos.mjs";
import { mudancasDoEfeito, ehEfeitoDeUso, notaDeUso } from "../versao.mjs";
import { plural } from "../plural.mjs";
import { comMestre, oferecerAoMestre } from "../pelo-mestre.mjs";
import { aplicarBeneficios, removerBeneficios } from "../sincronia.mjs";

const { ADD } = MODOS_EFEITO;
const ICONE = `modules/${MODULO}/assets/negocio.svg`;
const PREFIXO = "Negócio: ";

export { obterMorador as obterFrequentador };

const AVISO_ESTRUTURA = "Benefícios de estruturas não se acumulam com os de bases e domínios.";

function idBeneficio(origem, nome, tipo, detalhes) {
  return `${origem}|${tipo}|${nome}|${JSON.stringify(detalhes)}`;
}

function novoEfeito(negocio, nome, descricao, changes, origem) {
  const beneficioId = idBeneficio(origem, nome, "passivo",
    changes.map(c => ({ key: c.key, mode: c.mode })));
  return {
    name: `${PREFIXO}${nome}`,
    img: ICONE,
    disabled: false,
    transfer: false,
    description: `<p>${descricao}</p><p><em>Benefício do negócio ${negocio.name}. ${AVISO_ESTRUTURA}</em></p>`,
    changes,
    flags: {
      [MODULO]: { negocioUuid: negocio.uuid, origem, beneficioId },
      tormenta20: { onuse: false }
    }
  };
}

const ESCOPOS_USO = {
  atributo: "ability", pericia: "skill", ataque: "attack",
  magia: "spell", poder: "power", consumivel: "consumable", equipamento: "equipment"
};

function novoEfeitoUso(negocio, nome, descricao, uso, items, origem) {
  const t20 = { onuse: true, durationScene: false, custo: uso.custo ?? "" };
  for (const esc of uso.escopos ?? []) t20[ESCOPOS_USO[esc] ?? esc] = true;
  if (items) t20.items = items;
  const changes = uso.changes?.length ? foundry.utils.deepClone(uso.changes) : [];
  const beneficioId = idBeneficio(origem, nome, "uso", {
    changes: changes.map(c => ({ key: c.key, mode: c.mode })),
    escopos: uso.escopos ?? [], items: items ?? "", custo: uso.custo ?? ""
  });
  return {
    name: `${PREFIXO}${nome}`,
    img: ICONE,
    disabled: true,
    transfer: false,
    origin: negocio.uuid,
    description: `<p>${descricao}.</p>${notaDeUso(`do negócio ${negocio.name}`)}`,
    changes,
    flags: {
      [MODULO]: { negocioUuid: negocio.uuid, origem, beneficioId, ...(uso.soDesarmado && { soDesarmado: true }) },
      tormenta20: t20
    }
  };
}

/** Efeitos de um único ativo (a Espionagem Industrial reaproveita esta função). */
function efeitosDoAtivo(negocio, def, escolha, origem, conjurador, sufixo = "", oficio = null) {
  const efeitos = [];
  const nome = `${def.nome}${sufixo}`;

  for (const uso of def.efeitosUso ?? []) {
    const items = uso.itemsDaEscolha ? escolha : uso.items;
    if (uso.itemsDaEscolha && !escolha) continue;
    const rotulo = uso.itemsDaEscolha ? `${nome} (${escolha})` : nome;
    efeitos.push(novoEfeitoUso(negocio, rotulo, uso.desc ?? def.beneficio, uso, items, origem));
  }

  const bloco = def.efeito;
  if (!bloco) return efeitos;
  if (def.conjurador && !conjurador?.[def.conjurador]) return efeitos;

  let changes = bloco.changes ? foundry.utils.deepClone(bloco.changes) : [];
  let rotulo = nome;
  if (bloco.oficioPorFrequentador) {
    if (!oficio) return efeitos;
    changes = [{ key: `system.pericias.${oficio}.bonus`, mode: ADD, value: String(bloco.bonus ?? 1) }];
    rotulo = `${nome} (${labelPericia(oficio)})`;
  }
  if (bloco.escolha === "social") {
    if (!escolha) return efeitos;
    changes = [{ key: `system.pericias.${escolha}.bonus`, mode: ADD, value: "1" }];
    rotulo = `${nome} (${labelPericia(escolha)})`;
  }
  if (!changes.length) return efeitos;
  efeitos.push(novoEfeito(negocio, rotulo,
    `${def.beneficio}.${bloco.nota ? ` <em>${bloco.nota}</em>` : ""}`,
    changes, origem));
  return efeitos;
}

/**
 * Lista de efeitos que UM frequentador deve receber. O ator é usado para
 * saber se ele é conjurador arcano/divino (Altar e Círculo de Poder).
 */
export function montarEfeitosPara(negocio, ator, oficio = null) {
  const s = negocio.system;
  const cat = obterAtivos(negocio);
  const conjurador = tipoConjurador(ator);
  const efeitos = [];

  for (const entrada of s.ativos) {
    if (entrada.ativo === false || s.ativosExcedentes.has(entrada.id)) continue;
    const def = cat[entrada.key];
    if (!def) continue;
    const origem = `ativo:${entrada.id}`;

    if (def.escolha === "ativo") {
      const alvo = cat[entrada.escolha];
      if (!alvo || s.possuiAtivo(entrada.escolha) || alvo.escolha === "ativo") continue;
      efeitos.push(...efeitosDoAtivo(negocio, alvo, entrada.escolhaSub, `${origem}:espionagem`,
        conjurador, " (Espionagem)", oficio));
      continue;
    }
    efeitos.push(...efeitosDoAtivo(negocio, def, entrada.escolha, origem, conjurador, "", oficio));
  }
  return efeitos;
}

/** O negócio tem um ativo funcionando cujo bônus vai no Ofício de cada frequentador? */
export function temOficioPorFrequentador(negocio) {
  const s = negocio.system;
  const cat = obterAtivos(negocio);
  return s.ativos.some(a => a.ativo !== false && !s.ativosExcedentes.has(a.id) && cat[a.key]?.efeito?.oficioPorFrequentador);
}

/** Efeitos do negócio em todos os frequentadores com acesso (`refazer` recria tudo). */
export async function sincronizarEfeitos(negocio, { silencioso = false, refazer = !silencioso } = {}) {
  const frequentadores = await Promise.all(negocio.system.frequentadores.map(f => obterMorador(f.uuid)));
  const feito = await comMestre(negocio, "sincronizar", frequentadores, { refazer }) ?? { criados: 0, removidos: 0, total: 0, atores: 0 };
  if (!silencioso && feito.atores) ui.notifications.info(`Negócio: benefícios sincronizados com ${plural(feito.atores, "frequentador", "frequentadores")} (${plural(feito.total, "efeito", "efeitos")}).`);
  return feito;
}

async function gravar(negocio, { refazer = false }) {
  const resultados = await Promise.all(negocio.system.frequentadores.map(async (freq) => {
    const ator = await obterMorador(freq.uuid);
    if (!ator) return null;
    const conta = freq.receberEfeitos !== false;
    const desativados = new Set(freq.beneficiosDesativados ?? []);
    const efeitos = conta ? montarEfeitosPara(negocio, ator, freq.oficio)
      .filter(efeito => !desativados.has(efeito.flags?.[MODULO]?.beneficioId)) : [];
    return { ...await aplicarBeneficios(ator, "negocioUuid", negocio.uuid, efeitos, { refazer }), conta };
  }));

  let criados = 0, removidos = 0, total = 0, atores = 0;
  for (const r of resultados) {
    if (!r) continue;
    removidos += r.removidos;
    criados += r.criados;
    total += r.total;
    if (r.conta) atores++;
  }
  console.debug(`${MODULO} | Negócio: ${removidos} efeitos removidos, ${criados} criados em ${atores} frequentador(es).`);
  return { criados, removidos, total, atores };
}

/** Remove os efeitos do negócio de todos os frequentadores (e de um extra opcional). */
export async function removerEfeitos(negocio, uuidExtra = null) {
  const uuids = [uuidExtra, ...negocio.system.frequentadores.map(f => f.uuid)];
  return await comMestre(negocio, "remover", await Promise.all(uuids.map(obterMorador)), { uuidExtra }) ?? 0;
}

async function remover(negocio, { uuidExtra = null }) {
  const uuids = new Set(negocio.system.frequentadores.map(r => r.uuid));
  if (uuidExtra) uuids.add(uuidExtra);
  const contagens = await Promise.all([...uuids].map(async (uuid) => {
    const ator = await obterMorador(uuid);
    return ator ? removerBeneficios(ator, "negocioUuid", negocio.uuid) : 0;
  }));
  return contagens.reduce((t, n) => t + n, 0);
}

oferecerAoMestre(TIPO_NEGOCIO, { sincronizar: gravar, remover });

/**
 * Caminhos que o ator já recebe de bases e domínios — usados para avisar,
 * na lista de benefícios, quando um bônus do negócio não se acumularia.
 */
export function caminhosDeOutrasEstruturas(ator) {
  const mapa = new Map();
  for (const efeito of ator?.effects ?? []) {
    const flags = efeito.flags?.[MODULO];
    if (!flags || flags.negocioUuid) continue;
    if (!flags.baseUuid && !flags.dominioUuid) continue;
    if (ehEfeitoDeUso(efeito)) continue;
    for (const change of mudancasDoEfeito(efeito)) {
      if (!mapa.has(change.key)) mapa.set(change.key, efeito.name);
    }
  }
  return mapa;
}
