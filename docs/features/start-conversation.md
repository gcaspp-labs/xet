# Iniciar conversa

A equipe busca um contato e começa a conversa pelo número do próprio setor. Iniciar já conta como assumir o chamado.

## Regras

1. Qualquer atendente busca um contato e inicia uma conversa pelo número do próprio setor. A janela Novo chamado abre pelo "+" da coluna Meus chamados em Chamados ou pela ação Novo chamado de um contato em Contatos, já com o contato escolhido; em Chamados, o administrador escolhe por qual setor iniciar: em Todos os setores, a janela pede o setor (só os ativos, obrigatório, com "Escolha um setor") e só libera o contato e a mensagem depois da escolha; com um setor escolhido no seletor do topo, usa esse setor, sem pedir de novo; se o setor escolhido no topo estiver desativado, a janela volta a pedir o setor, só entre os ativos.
2. O contato precisa ter telefone.
3. Ao enviar a primeira mensagem, cria-se um chamado atribuído a quem iniciou.
4. Se já existir chamado aberto para o contato no mesmo setor, o sistema direciona para ele. Isso não autoriza outro atendente a responder: continua sendo necessária a transferência.
5. O chamado aberto é conferido assim que o contato e o setor estão escolhidos, e de novo a cada troca de setor. Trocar o setor mantém o contato escolhido, nas duas entradas da janela: por Chamados e pela ação Novo chamado de um contato em Contatos. Enquanto a conferência não termina, o Enviar fica desligado. Se ele surgir enquanto a mensagem é escrita (o cliente escreveu ou outro atendente iniciou ao mesmo tempo), a mensagem não é enviada, e o atendente é direcionado ao chamado existente.
6. A primeira mensagem é um texto; arquivos e áudios seguem pela conversa depois de criado o chamado.
7. A primeira mensagem segue as regras de envio da conversa: com o número desconectado, o chamado é criado e a mensagem fica com falha, para o responsável reenviar.
8. Iniciar o chamado conta como assumi-lo: fica registrado no histórico, e o chamado começa com "Fulano abriu e assumiu o chamado", em todos os chamados, inclusive os antigos. O banco guarda só a ação `ticket_started`; a frase é montada na tela.
9. A janela "Novo chamado" tem um botão para cadastrar o contato ali mesmo; ao salvar, o novo contato já fica escolhido para a primeira mensagem.
10. Em Contatos, atendente e supervisor iniciam pelo próprio setor, mesmo quando a lista mostra contatos de outros setores, e não escolhem setor na janela; sem setor, não veem a ação Novo chamado.
11. O administrador sempre escolhe na janela aberta por Contatos um setor ativo, obrigatório, com "Escolha um setor", sem herdar o filtro de setor da lista; com o contato já escolhido, o campo da mensagem aparece, e o Enviar só liga depois da escolha e da conferência de chamado aberto. Trocar o setor mantém o contato escolhido.
12. Depois do envio, a tela abre o chamado criado em Chamados, com a primeira mensagem na conversa.
13. A ação Novo chamado de um contato sem telefone abre a janela bloqueada, com o motivo e sem envio; nenhum chamado é criado.

## Fora do escopo / limites conhecidos

- Com a API oficial, fora da janela de 24 horas só é possível enviar modelos aprovados, o que muda a primeira mensagem (ver `docs/architecture.md`).

## Relacionado

- Dados: `tickets` (`created_by_id`), `audit_logs` (`ticket_started`).

## Histórico

- 2026-11-11: regras migradas do `spec.md` (Iniciar conversas).
- 2026-11-14: a janela passa a "Novo chamado", o aviso a "Chamado iniciado" e o registro de sistema a "Fulano abriu e assumiu o chamado" (regras 8 e 9), mostrado também nos chamados antigos; nada no banco muda. Decisão de Laboratório de 14/11/2026, ticket [#185](https://github.com/gcaspp-labs/xet/issues/185). A regra 8 dizia "Iniciar a conversa conta como assumir o chamado: fica registrado no histórico, e a conversa começa com «Fulano iniciou a conversa e assumiu o chamado»."
- 2026-11-18: regra 1 alterada; spec [#159](https://github.com/gcaspp-labs/xet/issues/159), ticket #157. Dizia "O administrador escolhe por qual setor iniciar, como no painel.".
- 2026-12-01: regra 1 alterada (em Todos os setores, a janela Novo chamado pede o setor, só os ativos e obrigatório; com um setor escolhido no seletor do topo de Chamados, usa esse setor); ticket [#610](https://github.com/gcaspp-labs/xet/issues/610). A regra terminava em «o administrador escolhe por qual setor iniciar, na janela de Novo chamado, aberta pelo "+" da coluna Meus chamados em Chamados.».
- 2026-12-01: regra 1 alterada (com um setor desativado escolhido no topo de Chamados, a janela Novo chamado volta a pedir o setor, só entre os ativos, em vez de usar o desativado); ticket [#610](https://github.com/gcaspp-labs/xet/issues/610). A regra terminava em «com um setor escolhido no seletor do topo, usa esse setor, sem pedir de novo.».
- 2026-12-09: regra 1 alterada (a janela Novo chamado também abre pela ação Novo chamado da lista de Contatos, já com o contato escolhido); spec [#718](https://github.com/gcaspp-labs/xet/issues/718), ticket [#721](https://github.com/gcaspp-labs/xet/issues/721), PR [#743](https://github.com/gcaspp-labs/xet/pull/743). Dizia «Qualquer atendente busca um contato e inicia uma conversa pelo número do próprio setor. O administrador escolhe por qual setor iniciar, na janela de Novo chamado, aberta pelo "+" da coluna Meus chamados em Chamados: em Todos os setores, a janela pede o setor (só os ativos, obrigatório, com "Escolha um setor") e só libera o contato e a mensagem depois da escolha; com um setor escolhido no seletor do topo, usa esse setor, sem pedir de novo; se o setor escolhido no topo estiver desativado, a janela volta a pedir o setor, só entre os ativos.».
- 2026-12-09: regra 5 alterada (o chamado aberto é conferido ao escolher o contato e o setor e a cada troca de setor, com o Enviar desligado até o fim); spec [#718](https://github.com/gcaspp-labs/xet/issues/718), ticket [#721](https://github.com/gcaspp-labs/xet/issues/721), PR [#743](https://github.com/gcaspp-labs/xet/pull/743). Dizia «O chamado aberto é conferido ao escolher o contato. Se ele surgir enquanto a mensagem é escrita (o cliente escreveu ou outro atendente iniciou ao mesmo tempo), a mensagem não é enviada, e o atendente é direcionado ao chamado existente.».
- 2026-12-09: regras 10 a 13 acrescentadas (setor em Contatos para atendente e supervisor; escolha do setor pelo administrador; navegação ao chamado após o envio; contato sem telefone com a janela bloqueada); spec [#718](https://github.com/gcaspp-labs/xet/issues/718), ticket [#721](https://github.com/gcaspp-labs/xet/issues/721), PR [#743](https://github.com/gcaspp-labs/xet/pull/743).
- 2026-12-09: regra 5 complementada (trocar o setor na janela mantém o contato escolhido nas duas entradas, por Chamados e pela ação Novo chamado de Contatos), pela decisão de 08/12/2026 de que a janela é a mesma nos dois lugares; spec [#718](https://github.com/gcaspp-labs/xet/issues/718), ticket [#721](https://github.com/gcaspp-labs/xet/issues/721), PR [#743](https://github.com/gcaspp-labs/xet/pull/743). Acrescentado: «Trocar o setor mantém o contato escolhido, nas duas entradas da janela: por Chamados e pela ação Novo chamado de um contato em Contatos.».
- 2026-12-09: regra 10 complementada (atendente ou supervisor sem setor não vê a ação Novo chamado, porque a ação some para quem não tem setor); spec [#718](https://github.com/gcaspp-labs/xet/issues/718), ticket [#721](https://github.com/gcaspp-labs/xet/issues/721), PR [#743](https://github.com/gcaspp-labs/xet/pull/743). Acrescentado: «sem setor, não veem a ação Novo chamado.».
