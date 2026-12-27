/**
 * t20-hayd-bases-e-dominios | main.mjs
 * Ponto de entrada do módulo combinado.
 *
 * Bases e Domínios são dois subsistemas independentes que só passaram a
 * viver no mesmo pacote — cada um registra seu próprio tipo de ator
 * ("base-hayd" e "dominio"), sua própria ficha, seus próprios settings e
 * seus próprios Hooks, exatamente como faziam nos módulos originais
 * t20-hayd-bases e t20-hayd-dominios. Importá-los aqui só dispara o
 * registro de cada um; nenhum dos dois módulos sabe da existência do outro.
 *
 * Negócios ("negocio") é o terceiro subsistema: tem tipo de ator, ficha e
 * settings próprios, e reaproveita o visual, o caixa e os testes das Bases.
 */
import './hayd-ui-base.mjs';
import "./bases/main.mjs";
import "./dominios/main.mjs";
import "./negocios/main.mjs";
import "./correcao-obras.mjs";
import "./janela-de-uso.mjs";
import "./migracao.mjs";
import "./ressincronizar-v14.mjs";

import { somarCdDaFicha } from "./cd-da-ficha.mjs";
Hooks.once("init", () => somarCdDaFicha(CONFIG.Item.dataModels));
import { registrarTesteRemoto } from "./teste-remoto.mjs";
Hooks.once("ready", registrarTesteRemoto);
import { registrarPeloMestre } from "./pelo-mestre.mjs";
Hooks.once("ready", registrarPeloMestre);
import { registrarCartoesDominio } from "./dominios/acoes.mjs";
Hooks.once("ready", registrarCartoesDominio);
