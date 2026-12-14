# Editar e excluir mensagens em Chamados

O responsável do chamado aberto edita o texto ou a legenda de uma mensagem enviada pelo XET, ou a exclui para todos ou só no XET ("para mim"), pelo menu da mensagem na tela Chamados (#293, spec #290). A conversa mostra "Editada" e "Excluída" nas alterações do cliente e do celular do setor, e um aviso no lugar do conteúdo que o XET ocultou. As versões e a exclusão são consultáveis em Atendimentos (jornada `atendimentos-message-revisions`, #294).

## Sub-features

- [jornada] O menu da mensagem enviada oferece Responder, Editar e Excluir, nessa ordem.
- [jornada] Editar usa a faixa "Editando" no compositor, com o texto sem o apelido; Cancelar não chama a API e devolve o rascunho que já existia.
- [jornada] Salvar a edição troca o texto da mesma mensagem, com "Editada", nas duas sessões, sem recarregar e sem mensagem nova.
- [jornada] A janela de exclusão mostra "Excluir para todos", "Excluir para mim" e "Cancelar"; Cancelar não exclui.
- [jornada] Excluir para mim troca o conteúdo por "Mensagem excluída no XET" nas duas sessões e depois de recarregar.
- [jornada] Edição e exclusão do cliente mostram o conteúdo conhecido com "Editada" e "Excluída".
- [jornada] Pelo mouse, abrir Editar foca o campo com o cursor no fim e Cancelar devolve o foco ao compositor (jornada `foco-por-mouse`).
- [não coberto] Resultado incerto do WhatsApp na tela, prazo de 15 minutos e de exclusão para todos, mensagem enviando ou com falha, áudio, temas, teclado, confirmação duplicada, prévia na lista (inclusive excluir para todos), citação em preparo que some quando a mensagem citada é excluída, supervisor já conectado, mensagem do celular sem menu e perda de responsável durante a edição (testes ponta a ponta em `frontend/e2e/message-edit-delete.spec.ts`).
- [manual] Edição de texto e legenda e exclusão para todos chegando num celular real pelo Whatsmeow.

## How to get to it

1. Uma mensagem do cliente chega, o atendente assume o chamado em `/chamados/<id>` e responde.
2. Passando o mouse (ou com o foco) na mensagem enviada, o botão "Ações da mensagem" (⋯) abre o menu com Responder, Editar e Excluir.

## Driving it

```bash
scripts/verify/scripts/drive.sh edit-delete-messages-chamados
```

- Mensagem enviada: `getByRole('region', { name: 'Conversa', exact: true }).getByRole('listitem', { name: 'Mensagem enviada' })`; o menu é o botão "Ações da mensagem" dentro dela.
- Edição: faixa `getByRole('group', { name: 'Editando mensagem' })`, campo "Editar mensagem" e botão "Salvar edição".
- Exclusão: `getByRole('dialog', { name: 'Excluir mensagem' })`.
- Edição e exclusão do cliente: `t.phone(setor).edit(...)` e `.revoke(...)`.

## Gotchas

- Achar a mensagem pela posição (`nth`), não pelo texto: o texto muda com a edição e some com a exclusão.
- Com a janela de exclusão aberta, o resto da página sai da árvore de acessibilidade: confira a mensagem com `locator('li[id^="message-"]')`.
- A recusa do WhatsApp volta como 502: a jornada declara `t.expectStatus(502, { path: /^\/api\/messages\/\d+\/edit$/ })` antes de salvar, e só a resposta daquela rota deixa de contar como falha; um 502 de outra rota, ou de outro código, continua falhando a jornada. Uma RegExp com as flags `g` ou `y` guarda estado (`lastIndex`) entre conferências; o kit a copia sem essas flags, então pode usá-las sem risco. `failNextChange` arma a recusa da próxima alteração para todos do setor.
- Os prazos (15 minutos e dois dias) vêm do relógio do servidor; a jornada não os percorre.
- O adaptador falso não prova o WhatsApp real: a edição de legenda e a revogação reais são `[manual]`.

## Estado final observável

- **Tela:** a primeira mensagem enviada com o texto novo e "Editada"; a segunda com o aviso "Mensagem excluída no XET"; a do cliente com o texto novo, "Editada" e "Excluída".
- **`messages`:** a primeira enviada com `edited_at` preenchido e sem exclusão; a segunda com `deletion_scope = 'local'` e `deletion_origin = 'agent'`.
- **`message_actions`:** `edit:accepted` e `delete_local:accepted`.
