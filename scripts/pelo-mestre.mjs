/**
 * t20-hayd-bases-e-dominios | pelo-mestre.mjs
 * Uma base, domínio ou negócio mexe na ficha de vários personagens, e um
 * jogador só pode gravar na sua. Quando ele usa a ficha da estrutura, o que
 * toca as fichas dos outros é feito na tela do Mestre: benefícios e
 * dinheiro ou PM que a estrutura entrega.
 *
 * Cada tipo de estrutura oferece as suas tarefas com `oferecerAoMestre`. O
 * Mestre só atende quem é dono da estrutura, e refaz as contas por conta
 * própria: o pedido leva apenas o nome da tarefa e o mínimo de dados.
 */
const MODULO = "t20-hayd-bases-e-dominios";
const CANAL = `module.${MODULO}`;
const TEMPO_LIMITE_MS = 20 * 1000;

/** Tipo do ator → { nome da tarefa: async (estrutura, dados) => resultado }. */
const tarefas = new Map();
const pendentes = new Map();

export function oferecerAoMestre(tipo, funcoes) {
  tarefas.set(tipo, { ...tarefas.get(tipo), ...funcoes });
}

/**
 * Executa a tarefa da estrutura aqui ou, se alguma das fichas `atores` for de
 * outro jogador, na tela do Mestre. Sem Mestre conectado, roda aqui mesmo: a
 * tarefa cuida só das fichas que este usuário controla.
 */
export async function comMestre(estrutura, nome, atores, dados = {}) {
  const local = () => tarefas.get(estrutura.type)[nome](estrutura, dados);
  if (game.user.isGM || atores.every(ator => !ator || ator.isOwner)) return local();
  const mestre = game.users.activeGM;
  if (!mestre) {
    ui.notifications.warn("Sem Mestre conectado: só mudou o que está nas fichas que você controla.");
    return local();
  }
  const id = foundry.utils.randomID();
  const resposta = await new Promise((resolver) => {
    const timer = setTimeout(() => concluir(id, { erro: "o Mestre não respondeu a tempo" }), TEMPO_LIMITE_MS);
    pendentes.set(id, { resolver, timer });
    game.socket.emit(CANAL, {
      acao: "peloMestre", id, destino: mestre.id, origem: game.user.id, estrutura: estrutura.uuid, nome, dados
    });
  });
  if (!resposta.erro) return resposta.resultado;
  ui.notifications.warn(`As fichas dos outros personagens não mudaram: ${resposta.erro}.`);
  return null;
}

function concluir(id, resposta) {
  const pendente = pendentes.get(id);
  if (!pendente) return;
  pendentes.delete(id);
  clearTimeout(pendente.timer);
  pendente.resolver(resposta);
}

async function atender({ id, origem, estrutura: uuid, nome, dados }) {
  const responder = (resposta) => game.socket.emit(CANAL, { acao: "mestreRespondeu", id, destino: origem, ...resposta });
  const estrutura = await fromUuid(uuid).catch(() => null);
  const usuario = game.users.get(origem);
  const tarefa = tarefas.get(estrutura?.type)?.[nome];
  if (!tarefa || !usuario || !estrutura.testUserPermission(usuario, "OWNER"))
    return responder({ erro: "você não é dono desta ficha" });
  try {
    responder({ resultado: await tarefa(estrutura, dados) });
  } catch (err) {
    console.error(`${MODULO} | Falha no pedido de ${usuario.name} (${nome}).`, err);
    responder({ erro: "houve um erro na tela do Mestre" });
  }
}

export function registrarPeloMestre() {
  game.socket.on(CANAL, (msg) => {
    if (msg?.destino !== game.user.id) return;
    if (msg.acao === "peloMestre" && game.user.isGM) atender(msg);
    else if (msg.acao === "mestreRespondeu") concluir(msg.id, msg);
  });
}

/**
 * Ao excluir a estrutura, tira das fichas os benefícios dela. Quem limpa é o
 * Mestre conectado; sem ele, quem excluiu cuida das fichas que controla.
 */
export function limparAoExcluir(tipo) {
  Hooks.on("deleteActor", (estrutura, _opcoes, userId) => {
    if (estrutura.type !== tipo || game.user.id !== (game.users.activeGM?.id ?? userId)) return;
    tarefas.get(tipo).remover(estrutura, {})
      .catch(err => console.debug(`${MODULO} | Falha ao limpar os benefícios de ${estrutura.name}.`, err));
  });
}
