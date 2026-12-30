import test from "node:test";
import assert from "node:assert/strict";

/* O mínimo do Foundry para rodar as contas dos três tipos de ficha. */
globalThis.foundry = {
  abstract: { TypeDataModel: class {} },
  data: { fields: {} },
  utils: { deepClone: structuredClone, escapeHTML: String }
};
Math.clamp ??= (v, min, max) => Math.min(max, Math.max(min, v));
globalThis.Hooks = { on() {}, once() {} };
globalThis.CONFIG = {};

const { NegocioData } = await import("../scripts/negocios/data.mjs");
const { BaseData } = await import("../scripts/bases/data.mjs");
const { CONSTRUCOES, terrenoPermite, unidadesPagas } = await import("../scripts/dominios/catalogo.mjs");
const { COMODOS, periciasDoComodo } = await import("../scripts/bases/catalogo.mjs");
const { ATIVOS } = await import("../scripts/negocios/catalogo.mjs");

const ficha = (Classe, dados) => {
  const s = Object.assign(Object.create(Classe.prototype), dados);
  s.prepareDerivedData();
  return s;
};
const negocio = (nivel, ...ativos) => ficha(NegocioData, {
  nivel, ativos: ativos.map((a, i) => ({ id: String(i), ...(typeof a === "string" ? { key: a } : a) }))
});
const base = (...comodos) => ficha(BaseData, {
  porte: "suprema", tipo: "residencia", mobilias: [], seguranca: { outros: 0 },
  comodos: comodos.map((c, i) => ({ id: String(i), ...(typeof c === "string" ? { key: c } : c) }))
});

test("negócio rende T$ 100 × nível; com o Empório, TO 100 × nível", () => {
  assert.equal(negocio(5).rendimentoBase, 500);
  assert.equal(negocio(5, "bazar", "emporio").rendimentoBase, 5000);
  assert.equal(negocio(5, "bazar", { key: "emporio", ativo: false }).rendimentoBase, 500);
  assert.equal(negocio(3, "bazar", { key: "espionagem-industrial", escolha: "emporio" }).rendimentoBase, 3000);
});

test("subir de nível: CD 20 + 2 × próximo e T$ 1.000 × próximo, com Estúdio e Escritório", () => {
  assert.deepEqual(negocio(3).proximoNivel, { nivel: 4, cd: 28, custo: 4000 });
  assert.deepEqual(negocio(3, "estudio", "escritorio").proximoNivel, { nivel: 4, cd: 23, custo: 2000 });
  assert.equal(negocio(7).proximoNivel, null);
});

test("Casa da Guarda e Quarto do Capitão só reforçam uma guarita inteira", () => {
  assert.equal(base("guarita", "casa-da-guarda", "quarto-do-capitao").segurancaTotal, 10);
  assert.equal(base({ key: "guarita", danificado: true }, "casa-da-guarda", "quarto-do-capitao").segurancaTotal, 0);
});

test("o Ídolo Dourado pode reforçar qualquer perícia do cômodo", () => {
  assert.deepEqual(periciasDoComodo(COMODOS["sala-de-guerra"]), ["guer", "inic"]);
  assert.deepEqual(periciasDoComodo(COMODOS.adega), []);
});

test("cada Povoado Afastado libera uma única construção de outro terreno", () => {
  const dominio = (...keys) => ({ terreno: { tipo: "planicie" }, construcoes: keys.map(key => ({ key })) });
  const pode = (key, ...ja) => terrenoPermite(dominio(...ja), CONSTRUCOES[key], CONSTRUCOES);
  assert.equal(pode("mina"), false);
  assert.equal(pode("mina", "povoado-afastado"), true);
  assert.equal(pode("madeireira", "povoado-afastado", "mina"), false);
  assert.equal(pode("madeireira", "povoado-afastado", "mina", "povoado-afastado"), true);
  assert.equal(pode("fazenda"), true);
});

test("sem ouro para todas, só as tropas sem soldo vão embora", () => {
  assert.equal(unidadesPagas(0.75, 0.25, 4), 3);
  assert.equal(unidadesPagas(1, 0.25, 4), 4);
  assert.equal(unidadesPagas(0, 0.5, 2), 0);
  assert.equal(unidadesPagas(0, 0, 2), 2);
});

test("todo pré-requisito aponta para algo que existe", () => {
  for (const a of Object.values(ATIVOS)) for (const p of a.prereqAtivos ?? []) assert.ok(ATIVOS[p], p);
  for (const c of Object.values(CONSTRUCOES)) for (const p of c.prereqs ?? []) assert.ok(CONSTRUCOES[p], p);
  for (const c of Object.values(COMODOS)) for (const p of c.prereqComodos ?? []) assert.ok(COMODOS[p], p);
});
