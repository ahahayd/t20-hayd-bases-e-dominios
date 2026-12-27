/**
 * t20-hayd-bases-e-dominios | homebrew-efeitos.mjs
 * Campos de efeito das janelas de homebrew (cômodo, mobília, ativo e
 * construção): o Mestre escolhe pelo nome o que o benefício melhora. Quem
 * conhece os caminhos do sistema ainda pode escrever um na opção "Outro".
 */
import { labelPericia } from "./bases/catalogo.mjs";

const LINHAS = 4;
const OUTRO = "outro";
const ADICIONAR = 2;

const GRUPOS = [
  ["Ficha", {
    "system.attributes.pv.bonus.total": "PV máximos",
    "system.attributes.pm.bonus.total": "PM máximos",
    "system.attributes.defesa.bonus": "Defesa",
    "system.attributes.cd": "CD das habilidades",
    "system.attributes.movement.walk": "Deslocamento (m)",
    "system.attributes.carga.bonus": "Limite de carga (espaços)",
    "system.equipamentos.limiteVestido": "Itens vestidos"
  }],
  ["Testes e dano", {
    "system.modificadores.pericias.geral": "Todas as perícias",
    "system.modificadores.pericias.resistencia": "Testes de resistência",
    "system.modificadores.pericias.ataque": "Testes de ataque",
    "system.modificadores.dano.geral": "Rolagens de dano"
  }],
  ["Redução de dano", {
    "system.tracos.resistencias.fogo.bonus": "Redução de fogo",
    "system.tracos.resistencias.frio.bonus": "Redução de frio"
  }]
];

const esc = (texto) => foundry.utils.escapeHTML(String(texto ?? ""));

/* Só perícias que existem na ficha. "Ofício" sozinho não existe no T20 (cada
 * ofício é uma perícia), e um bônus nele impede a ficha de abrir. */
function pericias() {
  return Object.keys(CONFIG.T20?.pericias ?? {})
    .filter(chave => chave !== "ofic")
    .map(chave => [`system.pericias.${chave}.bonus`, labelPericia(chave)])
    .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
}

const NOMES = Object.assign({}, ...GRUPOS.map(([, itens]) => itens));

/** Nome de um caminho dos grupos fixos (perícias têm nome próprio). */
export const nomeDoCaminho = (chave) => NOMES[chave];

/** Bloco com as linhas de efeito. `quem`: "moradores", "frequentadores" ou "regente". */
export function camposDeEfeito(quem) {
  const grupo = (rotulo, opcoes) => `<optgroup label="${rotulo}">${
    opcoes.map(([chave, nome]) => `<option value="${chave}">${esc(nome)}</option>`).join("")}</optgroup>`;
  const opcoes = [
    ...GRUPOS.map(([rotulo, itens]) => grupo(rotulo, Object.entries(itens))),
    grupo("Perícias", pericias())
  ].join("");
  const linhas = Array.from({ length: LINHAS }, (_, i) => `
    <div class="t20bd-efeito">
      <select name="chave${i}" aria-label="O que melhora">
        <option value="">— nenhum —</option>${opcoes}
        <option value="${OUTRO}">Outro (caminho do sistema)…</option>
      </select>
      <input type="text" name="valor${i}" placeholder="+1" aria-label="Bônus">
      <div class="t20bd-efeito-outro">
        <input type="text" name="caminho${i}" placeholder="system.pericias.luta.treinado" aria-label="Caminho do sistema">
        <select name="modo${i}" aria-label="Como aplicar">
          <option value="2">Somar</option>
          <option value="5">Substituir</option>
        </select>
      </div>
    </div>`).join("");
  return `<fieldset class="t20bd-efeitos"><legend>Bônus na ficha ${quem === "regente" ? "do" : "dos"} ${quem} (opcional)</legend>${linhas}</fieldset>`;
}

/** Lê as linhas do formulário no formato dos catálogos. */
export function lerEfeitos(dados) {
  const changes = [];
  for (let i = 0; i < LINHAS; i++) {
    const escolha = String(dados[`chave${i}`] ?? "").trim();
    let valor = String(dados[`valor${i}`] ?? "").trim().replace(/^[–−]/, "-");
    const outro = escolha === OUTRO;
    const key = outro ? String(dados[`caminho${i}`] ?? "").trim() : escolha;
    if (!key || !valor) continue;
    // Listas de modificadores somam textos: sem o sinal, "1" não vira bônus.
    if (key.startsWith("system.modificadores.") && /^[\d@]/.test(valor)) valor = `+${valor}`;
    changes.push({ key, mode: outro ? Number(dados[`modo${i}`]) || ADICIONAR : ADICIONAR, value: valor });
  }
  return changes;
}

/** Onde a mobília cabe: qualquer cômodo, fora da base ou só nos cômodos marcados. */
export function camposDeLocal(comodos) {
  const caixas = Object.entries(comodos)
    .sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR"))
    .map(([chave, def]) => `<label><input type="checkbox" name="local.${chave}"> ${esc(def.nome)}</label>`).join("");
  return `<div class="t20bd-local">
    <div class="form-group"><label>Onde pode ficar</label>
      <select name="onde">
        <option value="">Em qualquer cômodo</option>
        <option value="alguns">Só em alguns cômodos</option>
        <option value="exterior">Do lado de fora da base</option>
      </select></div>
    <div class="t20bd-local-lista">${caixas}</div>
  </div>`;
}

/** null = qualquer cômodo · lista de cômodos · "exterior". */
export function lerLocais(dados) {
  if (dados.onde === "exterior") return "exterior";
  if (dados.onde !== "alguns") return null;
  const marcados = Object.keys(dados)
    .filter(nome => nome.startsWith("local.") && dados[nome])
    .map(nome => nome.slice("local.".length));
  return marcados.length ? marcados : null;
}
