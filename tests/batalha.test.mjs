import test from "node:test";
import assert from "node:assert/strict";
import { resultadoDaBatalha, RESULTADOS_BATALHA } from "../scripts/dominios/catalogo.mjs";

test("cada diferença cai no resultado do livro, com 5 e 10 já no degrau de cima", () => {
  const esperado = {
    12: "Vitória Total", 10: "Vitória Total", 9: "Vitória", 5: "Vitória", 4: "Vitória Apertada", 1: "Vitória Apertada",
    [-1]: "Derrota", [-4]: "Derrota", [-5]: "Derrota Grave", [-9]: "Derrota Grave", [-10]: "Massacre", [-30]: "Massacre"
  };
  for (const [margem, nome] of Object.entries(esperado)) assert.equal(resultadoDaBatalha(Number(margem)).nome, nome, margem);
});

test("no empate vence quem tem o maior bônus", () => {
  assert.equal(resultadoDaBatalha(0, true).nome, "Vitória Apertada");
  assert.equal(resultadoDaBatalha(0, false).nome, "Derrota");
});

test("as perdas roladas são as que o texto promete", () => {
  for (const r of RESULTADOS_BATALHA) {
    for (const f of [r.ganho, r.perda, r.unidades].filter(Boolean)) assert.ok(r.desc.includes(f), `${r.nome}: ${f}`);
    assert.equal(!!r.construcao, r.desc.includes("construção"), r.nome);
    assert.equal(!!r.nivel, r.desc.includes("um nível"), r.nome);
  }
});
