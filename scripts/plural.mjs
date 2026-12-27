/** "1 item novo", "3 itens novos": o número com a palavra certa. */
export const plural = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;

/** Número escrito como em português: 0,25 e 1.500. */
export const numero = (n) => (Number(n) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/* Mesmas contas nos modelos das fichas: {{t20bdPlural 3 "mobília" "mobílias"}}, {{t20bdNumero 0.25}} */
Hooks.once("init", () => {
  Handlebars.registerHelper("t20bdPlural", (n, um, varios) => plural(n, um, varios));
  Handlebars.registerHelper("t20bdNumero", (n) => numero(n));
});
