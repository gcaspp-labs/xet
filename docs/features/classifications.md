# Classificações

Cada setor tem uma lista de classificações do atendimento, com o de-para para o campo Classificação do 4R. O supervisor cuida da lista do próprio setor, o administrador, das de todos os setores, pela tela Configurações › Classificações; o atendente só escolhe a classificação nos formulários de encerramento, Registrar atendimento e Correção.

## Regras

1. Cada setor tem sua lista de classificações, e cada classificação pertence a exatamente um setor. O chamado guarda a referência a uma classificação (no máximo uma, opcional), não o texto: mudar o nome de uma classificação muda o que aparece nos atendimentos que a usam.
2. A classificação tem nome obrigatório, não em branco, e de-para no 4R opcional. O nome é único no setor, sem diferenciar maiúsculas nem os espaços das pontas; a repetição é recusada com "Já existe uma classificação com este nome neste setor.". Nome vazio é recusado com "Informe o nome da classificação.".
3. O de-para no 4R é gravado sem os espaços das pontas; vazio grava nulo e só espaço é recusado com "O De-para no 4R não pode ficar em branco.". Ao criar, o campo vem preenchido com o mesmo texto do nome, editável, e para de acompanhar o nome quando é editado à mão. O de-para não é único nem é conferido contra o legado.
4. A classificação nasce ativa. Desativar tira a classificação da lista ativa dos formulários sem apagar o vínculo dos atendimentos que já a têm; reativar a devolve à lista.
5. Apagar apaga de verdade, depois de uma confirmação, e fica registrado na auditoria. O servidor recusa apagar a classificação usada por algum chamado, com "Esta classificação está em uso por chamados. Desative-a em vez de apagar.", e também a que aparece no histórico de correções de algum chamado, mesmo que nenhum chamado a use hoje, com "Esta classificação aparece no histórico de correções de chamados. Desative-a em vez de apagar.". Desativar continua permitido.
6. O supervisor gerencia as classificações do setor em que atua e recebe 403 nas de outro setor; o administrador gerencia as de todos os setores. O atendente não abre a tela de cadastro (recebe 403 nas rotas do cadastro) e só lê a lista ativa do setor do chamado no formulário.
7. A tela Configurações › Classificações (`/classificacoes`) fica no menu Configurações para supervisor e administrador, com a Topbar padrão; o atendente não vê o item e, se abrir o endereço, vai ao início. A tabela mostra Nome, De-para no 4R, Situação (Ativa ou Desativada) e, só para o administrador, Setor; no celular, vira cartões com os mesmos dados. Cada linha tem Editar, Desativar ou Reativar, e Apagar. O botão Nova classificação fica no cabeçalho e, para o administrador, só aparece quando há setor cadastrado.
8. A lista segue o padrão das tabelas de cadastro: busca geral em nome e de-para no 4R, filtros no cabeçalho — Nome e De-para no 4R por trecho ("contém", sem diferenciar maiúsculas nem acentos), Situação (Ativa, Desativada) e Setor (só para o administrador) por lista com caixa de seleção e busca —, ordenação pelo menu do cabeçalho por Nome (padrão), De-para no 4R, Situação e Setor (só para o administrador), paginação de 10, 20, 50 ou 100 e os avisos "Nenhuma classificação encontrada." e "Nenhuma classificação cadastrada.". A Situação ordena as ativas primeiro na crescente e as desativadas primeiro na decrescente; o de-para vazio fica por último nas duas direções. Busca, filtros, ordem, página e tamanho ficam no endereço (`?busca=`, `?nome=`, `?depara=`, `?situacao=`, `?setor=`, `?ordem=`, `?direcao=`, `?pagina=`, `?tamanho=`).
9. No formulário de cadastro, o administrador escolhe o setor só ao criar; editar altera apenas o nome e o de-para, sem mudar a classificação de setor. O supervisor não vê o campo Setor e cadastra no próprio setor. O setor é obrigatório ao criar (o formulário pede "Escolha o setor."; a API recusa sem setor).
10. Ao salvar, a tela avisa "Classificação salva"; desativar e reativar avisam "Classificação desativada" e "Classificação reativada"; apagar avisa "Classificação apagada".
11. A classificação desativada continua mostrando o nome na lista de Atendimentos, na ficha e no filtro; o atendimento sem classificação mostra "Sem classificação" na ficha e "—" na lista (ver [queue.md](queue.md), regra 11).

## Fora do escopo / limites conhecidos

- O campo Menu do 4R, que parece depender da classificação, continua em branco, assim como Complexidade, Prioridade e Instrução técnica; não há importação da lista de classificações do 4R.
- A classificação não é obrigatória e não entra no Dashboard nem em relatórios.

## Relacionado

- Dados: `classifications`, `tickets.classification_id`, `audit_logs` (`classification_created`, `classification_updated`, `classification_deleted`).
- Formulários e correção: [closing.md](closing.md). Lançamento no legado: [legacy-launch.md](legacy-launch.md). Lista de Atendimentos e ficha: [queue.md](queue.md).

## Histórico

- 2026-12-18: regras 1 a 11 acrescentadas; spec [#941](https://github.com/gcaspp-labs/xet/issues/941), tickets [#942](https://github.com/gcaspp-labs/xet/issues/942), [#943](https://github.com/gcaspp-labs/xet/issues/943), [#945](https://github.com/gcaspp-labs/xet/issues/945), [#946](https://github.com/gcaspp-labs/xet/issues/946) e [#959](https://github.com/gcaspp-labs/xet/issues/959), PRs [#949](https://github.com/gcaspp-labs/xet/pull/949), [#953](https://github.com/gcaspp-labs/xet/pull/953), [#959](https://github.com/gcaspp-labs/xet/pull/959), [#962](https://github.com/gcaspp-labs/xet/pull/962) e [#963](https://github.com/gcaspp-labs/xet/pull/963).
