import test from "node:test";
import assert from "node:assert/strict";
import { ehDesarmadoOuNatural, esconderLinhas } from "../scripts/janela-de-uso.mjs";

const arma = (name, proficiencia = "marcial", effects = []) =>
  ({ type: "arma", name, system: { proficiencia }, actor: { effects } });

test("ataque desarmado e armas naturais valem; arma comum não", () => {
  assert.ok(ehDesarmadoOuNatural(arma("Ataque desarmado", "simples")));
  assert.ok(ehDesarmadoOuNatural(arma("Garras", "natural")));
  assert.ok(!ehDesarmadoOuNatural(arma("Espada longa")));
});

test("só a linha marcada sai, e só com arma comum", () => {
  const efeitos = [
    { id: "a", flags: { "t20-hayd-bases-e-dominios": { soDesarmado: true } } },
    { id: "b", flags: { "t20-hayd-bases-e-dominios": {} } }
  ];
  const tirar = (item) => {
    const saiu = [];
    const html = { querySelector: (s) => ({ closest: () => ({ remove: () => saiu.push(/aprs\.(\w)\./.exec(s)[1]) }) }) };
    esconderLinhas({ item }, html);
    return saiu;
  };
  assert.deepEqual(tirar(arma("Espada longa", "marcial", efeitos)), ["a"]);
  assert.deepEqual(tirar(arma("Mordida", "natural", efeitos)), []);
  assert.deepEqual(tirar({ ...arma("Luta", "", efeitos), type: "pericia" }), []);
});
