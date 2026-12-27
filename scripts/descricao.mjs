/**
 * t20-hayd-bases-e-dominios | descricao.mjs
 * Escreve a mudança de um benefício do jeito que se fala na mesa
 * ("PV máximos +3", "rola 2d20 e usa o melhor"), para as listas de
 * benefícios de moradores e frequentadores.
 */
import { labelPericia } from "./bases/catalogo.mjs";
import { nomeDoCaminho } from "./homebrew-efeitos.mjs";

const ATRIBUTOS = { for: "Força", des: "Destreza", con: "Constituição", int: "Inteligência", sab: "Sabedoria", car: "Carisma" };
const ADICIONAR = 2;
const SOBREPOR = 5;

/* Chaves dos efeitos de uso (janela de rolagem). */
const NO_USO = { roll: "no teste", ataque: "no ataque", dano: "no dano", cd: "na CD" };

function valorComSinal(valor) {
  const texto = String(valor ?? "").trim();
  if (/^@/.test(texto)) return `+ ${texto.slice(1).replaceAll(".", " ")}`;
  return /^[+-]/.test(texto) ? texto.replace(/^-/, "–") : `+${texto}`;
}

export function descreverMudanca({ key, mode, value }) {
  const valor = String(value ?? "").trim();
  if (key in NO_USO) {
    if (/^2?(d20)?kh$/i.test(valor)) return "rola dois d20 e usa o melhor";
    if (/^2?(d20)?kl$/i.test(valor)) return "rola dois d20 e usa o pior";
    const porDado = valor.match(/^d\*(\d+)$/);
    if (porDado) return `+${porDado[1]} por dado`;
    return `${valorComSinal(valor)} ${NO_USO[key]}`;
  }
  const pericia = key.match(/^system\.pericias\.([^.]+)\.(\w+)$/);
  if (pericia?.[2] === "treinado") return `Treinamento em ${labelPericia(pericia[1])}`;
  const atributo = key.match(/^system\.modificadores\.pericias\.atr\.(\w+)$/);
  const nome = pericia ? labelPericia(pericia[1])
    : atributo ? `Perícias de ${ATRIBUTOS[atributo[1]] ?? atributo[1]}`
      : nomeDoCaminho(key) ?? key;
  if (Number(mode) === SOBREPOR) return `${nome} = ${valor}`;
  if (Number(mode ?? ADICIONAR) === ADICIONAR) return `${nome} ${valorComSinal(valor)}`;
  return `${nome}: ${valor}`;
}
