import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.Hooks = { on() {}, once() {} };
globalThis.CONFIG = {};
globalThis.game = {};
globalThis.foundry = { utils: { deepClone: structuredClone } };
const { aplicarBeneficios, assinar, planejar } = await import("../scripts/sincronia.mjs");
const { descreverMudanca } = await import("../scripts/descricao.mjs");

const M = "t20-hayd-bases-e-dominios";
const efeito = (nome, extra = {}) => {
  const dados = { name: nome, flags: { [M]: {} }, ...extra };
  dados.flags[M].assinatura = assinar({ name: nome, ...extra });
  return dados;
};

test("só entra o que é novo e só sai o que deixou de valer", () => {
  const atuais = [{ id: "a", ...efeito("Biblioteca") }, { id: "b", ...efeito("Calabouço") }];
  const plano = planejar(atuais, [efeito("Biblioteca"), efeito("Sacada")]);
  assert.deepEqual(plano.apagar, ["b"]);
  assert.deepEqual(plano.criar.map(e => e.name), ["Sacada"]);
});

test("efeito que mudou de conteúdo é trocado", () => {
  const plano = planejar([{ id: "a", ...efeito("Suíte", { valor: 3 }) }], [efeito("Suíte", { valor: 6 })]);
  assert.deepEqual([plano.apagar, plano.criar.length], [["a"], 1]);
});

test("efeito antigo, sem assinatura, é refeito; refazer recria tudo", () => {
  assert.deepEqual(planejar([{ id: "a", flags: { [M]: {} } }], [efeito("Bar")]).apagar, ["a"]);
  const igual = [{ id: "a", ...efeito("Bar") }];
  assert.deepEqual(planejar(igual, [efeito("Bar")]), { criar: [], apagar: [] });
  assert.equal(planejar(igual, [efeito("Bar")], true).criar.length, 1);
});

test("dois efeitos iguais contam como dois", () => {
  const plano = planejar([{ id: "a", ...efeito("Horta") }], [efeito("Horta"), efeito("Horta")]);
  assert.deepEqual([plano.apagar, plano.criar.length], [[], 1]);
});

test("cada personagem recebe os seus, mesmo ao mesmo tempo", async () => {
  // Como no Foundry: a operação é preenchida com o dono e gravada um instante depois.
  const ator = (uuid, isOwner = true) => ({
    uuid, isOwner, effects: [],
    async createEmbeddedDocuments(_tipo, dados, operacao) {
      operacao.parent = this;
      await new Promise(r => setTimeout(r, 5));
      operacao.parent.effects.push(...dados.map((d, i) => ({ ...d, id: `${uuid}${i}`, getFlag: (m, c) => d.flags[m][c] })));
    }
  });
  const [a, b, deOutro] = [ator("a"), ator("b"), ator("c", false)];
  const dados = (nome) => [{ name: nome, flags: { [M]: { baseUuid: "base" } } }];
  await Promise.all([
    aplicarBeneficios(a, "baseUuid", "base", dados("de a")),
    aplicarBeneficios(b, "baseUuid", "base", dados("de b")),
    aplicarBeneficios(b, "baseUuid", "base", dados("de b")),
    aplicarBeneficios(deOutro, "baseUuid", "base", dados("de c"))
  ]);
  assert.deepEqual([a, b, deOutro].map(x => x.effects.map(e => e.name)), [["de a"], ["de b"], []]);
});

test("mudanças escritas como se fala na mesa", () => {
  const d = (key, value, mode = 2) => descreverMudanca({ key, value, mode });
  assert.equal(d("system.attributes.pv.bonus.total", "3"), "PV máximos +3");
  assert.equal(d("system.pericias.conh.bonus", "1"), "Conhecimento +1");
  assert.equal(d("system.pericias.cava.treinado", "true", 5), "Treinamento em Cavalgar");
  assert.equal(d("roll", "kh", 0), "rola dois d20 e usa o melhor");
  assert.equal(d("dano", "d*1", 0), "+1 por dado");
  assert.equal(d("cd", "1"), "+1 na CD");
  assert.equal(d("system.attributes.pm.bonus.total", "@patamar"), "PM máximos + patamar");
  assert.equal(d("system.modificadores.pericias.atr.car", "+1"), "Perícias de Carisma +1");
});
