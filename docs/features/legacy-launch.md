# Lançamento no legado

As regras de quais atendimentos entram na fila do sistema legado (o "Cadastro de Atendimentos" da 4R) e de quais dados o robô recebe. O robô em si e a tela ficam nos tickets seguintes da spec [#410](https://github.com/gcaspp-labs/xet/issues/410).

## Situação do lançamento

Cada atendimento tem no máximo um lançamento, na tabela `legacy_launches`, ligado ao chamado:

| Situação   | Significado                                                        |
| ---------- | ------------------------------------------------------------------ |
| `pending`  | Na fila: esperando o robô, sem erro.                               |
| `launched` | Lançado, com o número que o legado devolveu e a data.              |
| `failed`   | Erro, com o tipo e o motivo em português e o número de tentativas. |
| `manual`   | Lançado manualmente: já foi lançado à mão no 4R, com o número quando informado, quem marcou e quando. Não vai ao robô. |

Um chamado nunca tem dois lançamentos. Quando a linha já existe, enfileirar de novo não muda nada. Um lançamento `launched` não volta para a fila, e um `manual` só sai pelo **Desfazer** descrito abaixo, que apaga a linha.

## Quais atendimentos são lançáveis

- **Lançável:** chamado encerrado normalmente (`status = 'closed'` e `closure_type = 'resolved'`), inclusive o registro por telefone, que já nasce encerrado.
- **Não lançável:** cancelado, transferido para outro setor (a etapa de origem) e mesclado (o atendimento que foi mesclado num pendente ou num encerrado).
- O chamado que **recebeu** uma mesclagem (spec [#332](https://github.com/gcaspp-labs/xet/issues/332)) é lançado uma vez só, com os dados finais.
- **Mesclagem com reserva em curso:** se o robô já reservou o lançamento do atendimento que seria mesclado, a mesclagem é recusada com `409` e o aviso "Este chamado está sendo lançado no sistema legado agora. Tente mesclar de novo em alguns minutos.", e nada muda — o chamado, o lançamento e as mensagens ficam como estavam. A conferência da reserva e o apagamento do lançamento rodam na mesma transação da mesclagem, então o robô não consegue reservar no meio. Sem reserva, o lançamento que ainda não chegou ao legado sai da fila como antes.
- **Mesclagem de um chamado novo num atendimento encerrado:** a reserva que bloqueia é a do lançamento do **destino**. Se o robô já reservou o lançamento dele, a mesclagem é recusada com `409` e o aviso "Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.", e nada muda; a conferência e o movimento rodam na mesma transação. Mesclar em encerrado não cria lançamento nem reenvia o já lançado: o chamado novo mesclado é não lançável, e o lançamento do destino fica como estava.
- Corrigir um atendimento **antes** do lançamento vale: o robô lê os dados na hora de lançar. Corrigir **depois** de lançado não muda o legado, não cria lançamento novo e não volta o lançamento para a fila.

## Lançado manualmente

Quando alguém já lançou o atendimento à mão no 4R, o lançamento pode ser marcado como **Lançado manualmente** e sai da esteira do robô:

- **Quando:** em um atendimento **Não enviado** (cria o lançamento manual) ou com **Erro** (vira manual, limpando o erro e o número de tentativas). Em **Na fila**, **Enviando**, **Lançado** ou já manual, a marcação é recusada com `409`, com o motivo em português.
- **Quem marca:** quem encerrou o atendimento, o supervisor do setor do chamado e o administrador; os demais recebem `403`.
- **Número do 4R:** opcional. Um número que já está em outro lançamento é recusado com `409` e nada é gravado. O XET não confere o número no 4R.
- **Desfazer:** só o supervisor do setor do chamado e o administrador; apaga o lançamento e o atendimento volta a **Não enviado**. Quem não pode desfazer recebe `403`, e desfazer o que não é manual é recusado com `409`.
- **Barreira para o robô:** o robô nunca reserva um lançamento manual, e o lote, a contagem do lote, o envio individual e o **Tentar de novo** não o pegam nem o alteram. Pedir o envio individual de um manual é recusado com `409` e o aviso "Este atendimento está marcado como Lançado manualmente. Desfaça a marcação para enviá-lo.".
- **Andamento:** conta junto com **Lançado**.

As rotas são `POST /api/legacy-launch/{ticketId}/manual` (com `{legacyNumber}` opcional) e `DELETE /api/legacy-launch/{ticketId}/manual`. A situação manual aparece na listagem de Atendimentos, na lista de erros da tela Sistema legado e na ficha do atendimento, nas regras das seções abaixo; a marcação e o desfazer usam a mesma janela nas duas listas.

## Enfileirar

`Enqueue` grava o lançamento como `pending` quando o chamado é lançável. Ele roda dentro da transação de quem chama, para o encerramento, o registro por telefone e a mesclagem gravarem o lançamento junto com o chamado, e não duplica: a chave é o chamado (`on conflict (ticket_id) do nothing`).

O enfileiramento automático ([#418](https://github.com/gcaspp-labs/xet/issues/418)) só acontece com a **chave do lançamento automático ligada**. Aí, o encerramento normal, o registro por telefone e o chamado que recebeu a mesclagem gravam a linha **Na fila** na mesma transação do chamado, e o XET acorda o robô só **depois do commit**. Nada disso chama o legado nem o robô dentro da transação: o encerramento continua rápido e não depende de nenhum dos dois. Se o acordar falhar, o robô pega o trabalho na pergunta dele a cada minuto. Com a chave desligada, nada entra sozinho: os chamados encerrados antes de ligar só entram pelo lote da tela Sistema legado ou pelo envio individual na listagem de Atendimentos.

A rota `POST /api/legacy-launch/{ticketId}/enqueue`, do supervisor do setor do chamado e do administrador, é o **envio individual pela listagem**: grava a linha **Na fila** de um atendimento elegível que ainda não tem lançamento, com a chave do automático ligada ou desligada, e acorda o robô depois do commit. Ela não lança na hora e não muda um lançamento que já existe: pedir de novo o envio de um chamado que já está **Na fila** responde sucesso e não muda nada, e um **Lançado**, um **Lançado manualmente**, o lançamento com reserva em curso e o que está com erro são recusados com `409`. Nas duas mensagens de erro — o que espera alguém corrigir e o passageiro que ainda volta sozinho — a orientação é o **Tentar de novo**. Com a fila pausada, o trabalho entra e espera a retomada, sem rodar durante a pausa. A chave do chamado continua garantindo um lançamento só, mesmo com pedidos repetidos ou simultâneos.

## Dados enviados ao robô

O `Prepare` monta o lançamento neutro do contrato do robô ([#411](https://github.com/gcaspp-labs/xet/issues/411)) e confere o de-para antes de entregar:

| Campo       | Origem no XET                                                                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Protocolo   | Protocolo do chamado.                                                                                                                                                |
| Concluído   | Fim do chamado (`ended_at`).                                                                                                                                         |
| Contato     | Nome do contato do chamado.                                                                                                                                          |
| Cliente     | `organizations.legacy_code` do órgão do chamado.                                                                                                                     |
| Setor       | `modules.legacy_sector` do módulo escolhido, quando preenchido; senão, `sectors.legacy_sector` do setor do chamado.                                                  |
| Usuário     | `users.legacy_user` de quem encerrou (`closed_by_id`).                                                                                                               |
| Sistema     | `modules.legacy_system` do módulo escolhido.                                                                                                                         |
| Solicitação | Assunto, linha em branco e a linha `Protocolo: <protocolo>`.                                                                                                       |
| Solução     | Resolução do formulário de encerramento.                                                                                                                             |

O **módulo escolhido** é o primeiro em ordem alfabética do nome entre os módulos do chamado (`ticket_modules`), sem diferenciar maiúsculas e desempatando pelo id, ativo ou não. É **um lançamento só**: nunca um lançamento por módulo, e a quantidade de módulos não muda a Solicitação.

O **Setor do módulo tem prioridade** sobre o do setor do chamado. É o que separa Social de GED, que no legado são dois setores.

A **Solicitação** leva só o assunto, uma linha em branco e a linha `Protocolo: <protocolo>`. Nenhuma mensagem da conversa entra, nem a primeira recebida do contato nem a enviada pelo setor, e o registro por telefone sai igual. A linha do protocolo permite a operação _procurar_ do robô — que reconhece também o formato antigo, `Protocolo XET: <protocolo>`, dos chamados já lançados — e a conferência à mão.

## Sem lançamento duplicado

Antes de lançar, o robô **sempre procura o protocolo do XET** na lista do legado. Se achar, considera **Lançado** com o número encontrado e não lança de novo — é o que evita duplicar um lançamento feito à mão ou que caiu depois de clicar em Confirmar. O XET reserva um lançamento por vez com trava no banco, então dois robôs nunca pegam o mesmo; a reserva sem resposta por 10 minutos volta como resultado desconhecido, e a próxima tentativa procura antes de lançar. Lançamentos manuais antigos, feitos sem nenhuma das duas linhas do protocolo (`Protocolo:` ou `Protocolo XET:`), não são encontrados pela procura; por isso a data inicial do lote é a proteção principal contra duplicá-los.

## De-para faltando

O de-para faltando **nunca chega ao robô**. O `Prepare` devolve o erro de domínio `MappingMissing`, o lançamento fica `failed` com `mapping_missing` e o motivo, sem tentativa automática e sem acionar a pausa por falhas seguidas. Depois de corrigir o cadastro, **Tentar de novo** reenvia.

Os motivos são exatamente:

- `Usuário não encontrado no legado: atendente <nome>`
- `Módulo não configurado: <módulo> sem Sistema no legado`
- `Setor não configurado: <módulo> e <setor> sem Setor no legado` (o módulo escolhido e o setor do chamado, pelo nome)
- `Órgão sem Código no legado: <órgão>`
- `Chamado sem módulo.` — só quando o chamado não tem módulo nenhum.

## API interna com o robô

O XET é o dono da fila: o robô não guarda nada. As duas rotas ficam em `/internal/legacy/`, fora de `/api` e da sessão de usuário, e só aceitam `Authorization: Bearer <LEGACY_ROBOT_TOKEN>`, comparado em tempo constante. Sem o token configurado, elas **não são montadas** (respondem `404`) e o servidor registra um aviso na subida. O Caddy nunca repassa `/internal`: só o robô alcança essas rotas, pela rede interna do Compose.

### Reservar o próximo — `POST /internal/legacy/next`

Reserva **um** lançamento com trava no banco (`for update skip locked`), então dois pedidos simultâneos nunca recebem o mesmo. Responde `200` com `claimId` e os dados neutros abaixo, ou `204` quando não há nada a fazer.

- **Elegível:** `pending`, ou `failed` passageiro (`unavailable`, `unknown_result`) com a próxima tentativa vencida e menos de 5 tentativas. `failed` por de-para, login recusado, tela não reconhecida ou campo recusado espera o **Tentar de novo**.
- **Reserva vencida:** antes de reservar, uma reserva sem resposta do robô há mais de 10 minutos vira `failed` com `unknown_result` e volta a ser elegível. A próxima tentativa procura o protocolo no legado antes de lançar. Na 5ª tentativa não há próxima: a reserva vencida também fica sem data de próxima tentativa e espera o **Tentar de novo**.
- **De-para faltando:** o lançamento vira `failed` com `mapping_missing` e o motivo em português (regra acima), não é entregue, e a reserva seguinte é tentada na mesma chamada.

### Devolver o resultado — `POST /internal/legacy/results`

Recebe `{claimId, outcome: "launched", legacyNumber}` ou `{claimId, outcome: "failed", errorKind, errorReason}`. Só aceita o resultado da reserva correspondente e ainda aberta: repetido, vencido ou de outro pedido responde `409` e não muda nada. `mapping_missing` não é um erro do robô e é recusado.

- **Lançado:** grava `launched` com o número e a data, limpa erro e reserva e zera as falhas seguidas.
- **Erro passageiro** (`unavailable`, `unknown_result`): espera crescente de **1, 5, 15 e 60 minutos** antes da 2ª, 3ª, 4ª e 5ª tentativa. Na 5ª, não há próxima: espera o **Tentar de novo**. O `unavailable` conta para a pausa por falhas seguidas; o `unknown_result` conta, mas não pausa sozinho.
- **Erro fixo** (`login_refused`, `screen_unrecognized`, `field_refused`): fica `failed` com o tipo e o motivo, sem tentativa automática, e espera o **Tentar de novo**. O `login_refused` e o `screen_unrecognized` pausam a fila já na primeira falha; o `field_refused` não conta.

## Pausa por falhas seguidas

O XET conta as falhas seguidas do robô em `legacy_launch_settings.consecutive_failures`, na mesma transação do resultado do lançamento ([#422](https://github.com/gcaspp-labs/xet/issues/422)):

- **Contam:** `unavailable`, `login_refused`, `screen_unrecognized` e `unknown_result`.
- **Não contam:** `field_refused` e o de-para (`mapping_missing`), que são problema de um chamado ou do cadastro e não dizem que o legado está quebrado.
- **`login_refused` e `screen_unrecognized`** pausam já na primeira falha, porque tentar de novo não resolve.
- **`unavailable`** pausa quando a contagem chega a três falhas seguidas.
- **`unknown_result`** conta, mas não pausa sozinho.
- Um resultado **`launched`** zera a contagem, sem tirar uma pausa que já exista.

Enquanto a fila está pausada, `POST /internal/legacy/next` responde `204` e não entrega nada ao robô, em qualquer modo: o lote já enfileirado continua **Na fila** e nada se perde. Os resultados de reservas que já estavam com o robô continuam aceitos. A pausa guarda o motivo em português (`O legado ficou fora do ar`, `O login no legado foi recusado` ou `A tela do legado mudou`) e a data da primeira falha que a causou. Só o **Retomar lançamentos** (`resume: true`) limpa a pausa e a contagem, sem mexer na chave do automático.

Uma reserva que vence sem resposta do robô vira `unknown_result` direto no banco (`ReleaseStaleLegacyLaunchClaim`) e **não** conta para a pausa: não é uma falha reportada pelo robô. Com a fila pausada, o `next` responde `204` antes de soltar a reserva vencida, então ela fica presa até o **Retomar lançamentos**: nada se perde, só espera.

### Acordar — `POST <LEGACY_ROBOT_URL>/wake`

Quando há trabalho novo, o XET avisa o robô com o mesmo token e limite de 2 segundos. Se o aviso falhar, o fluxo segue: o robô pergunta sozinho a cada minuto.

## Lote, andamento e filtro pela API

A API da tela Configurações › Sistema legado ([#420](https://github.com/gcaspp-labs/xet/issues/420)) é dos três perfis, e o alcance é aplicado no servidor — a tela não é a proteção:

- **Atendente:** só os chamados que ele encerrou (`closed_by`).
- **Supervisor:** só os chamados do setor dele, a mesma regra do **Tentar de novo**.
- **Administrador:** todos.

O filtro de usuário (quem encerrou) é opcional, com o padrão **Todos**, e recorta a contagem do lote, o lote, o Andamento e os erros. O supervisor escolhe entre os usuários do setor dele, e o administrador, qualquer usuário; o atendente não tem filtro, porque o alcance já é ele. Um filtro que não é um número de usuário válido é recusado com `400` ("Filtro de usuário inválido."), e um usuário que não existe ou está fora do alcance, com `403`. O vocabulário é o da tela: **Lançado**, **Erro** e **Na fila**.

- **`GET /api/legacy-launch-settings`** — o estado do lançamento automático: `automaticEnabled` (a chave), `paused`, `pausedReason` (o motivo, ou `null`) e `consecutiveFailures` (as falhas seguidas). A chave e a pausa são separadas: durante a pausa a chave mostra o estado real. Só o administrador; supervisor e atendente recebem `403`.
- **`PUT /api/legacy-launch-settings`** com `{automaticEnabled, resume}` — liga ou desliga a chave e salva na hora, sem deploy. Sem `automaticEnabled`, a chave fica como está. Com `resume: true` (o **Retomar lançamentos** da [#422](https://github.com/gcaspp-labs/xet/issues/422)), limpa a pausa e a contagem de falhas seguidas sem mexer na chave. Qualquer outra mudança não mexe na pausa. Responde o estado novo, no formato do `GET`. Só o administrador.
- **`GET /api/legacy-launch/users`** — a lista de usuários do filtro, para o supervisor (os do setor dele) e o administrador (todos), cada um com a indicação de ativo; o atendente recebe `403`.

- **`GET /api/legacy-launch/batch?since=AAAA-MM-DD`** — quantos chamados o lote pegaria: encerrados e resolvidos com `closed_at` a partir do começo do dia escolhido, no horário de Brasília, e sem linha em `legacy_launches`, dentro do alcance e do filtro. O corte é o `closed_at`, não o `ended_at`: editar o fim do atendimento não tira nem põe o chamado no lote. É a contagem que a tela mostra antes de confirmar. Responde `{since, count}`.
- **`POST /api/legacy-launch/batch`** com `{since}` — na mesma transação, cria um lançamento **Na fila** para cada um desses chamados e, depois do commit, acorda o robô. A chave do chamado em `legacy_launches` faz repetir a mesma data não duplicar nada, e um chamado que já tem lançamento — inclusive o manual — não entra em outro lote. Responde `{since, created}`. Robô fora do ar não impede o lote: o acordar falha em silêncio e o robô pega o trabalho na pergunta dele.
- **`GET /api/legacy-launch/status`** — o andamento em quatro grupos que somam todos os lançamentos do alcance e do filtro: `launched` (Lançado, contando também o Lançado manualmente), `failed` (Erro que espera alguém corrigir e clicar em Tentar de novo), `pending` (Na fila) e `waitingRetry` (erro passageiro, `unavailable` ou `unknown_result`, que ainda volta sozinho porque está abaixo do limite de tentativas). Traz também `waitingRetryAttempt`, a maior tentativa entre os que ainda voltam sozinhos (0 quando nenhum espera nova tentativa; quem já gastou a 5ª não conta), que alimenta a legenda "Xª de `maxAttempts`"; `errors`, a lista de **todos** os lançamentos com erro do alcance e do filtro (`ticketId`, `protocol`, `contact`, `organization` do contato, `closedBy` com o nome de quem encerrou, `reason` em português, `kind`, `attempts` e `maxAttempts`), e `paused` (`reason` e `at`, ou `null`): os que esperam nova tentativa aparecem na lista e contam em `waitingRetry`, não em `failed`. O `kind` é o tipo do erro: `mapping_missing` é o erro de de-para, que nunca chega ao robô, e a tela mostra "—" nas tentativas; `unavailable` e `unknown_result` mostram "Xª de `maxAttempts`" enquanto voltam sozinhos.
- **`POST /api/legacy-launch/{ticketId}/retry`** — o **Tentar de novo**: volta o lançamento a **Na fila**, zera tentativas e a próxima espera e acorda o robô. É do **supervisor do setor do chamado**, do **atendente que encerrou o chamado** e do **administrador**; o atendente que não encerrou (inclusive quem só vê o chamado pela cadeia de transferências) e o supervisor de outro setor recebem `403`. Responde `404` quando o chamado não tem lançamento. Recusa com `409` o lançamento que existe e não está com erro ou está sendo tentado agora, e também o manual. Com a fila pausada, recusa com `409` e a mensagem "O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.".

## Tela do Sistema legado

Em **Configurações › Sistema legado** (rota `/admin/legado`), que abre para os três perfis e aparece no menu Configurações para todos, cada um vê o seu alcance. A ordem das seções é a do trabalho: o alerta de pausa e o lançamento automático (só o administrador vê os dois), o painel **Lançamento no 4R** com o lote e o Andamento, e os erros embaixo, na largura toda. No desktop, o lote e o Andamento ficam lado a lado dentro do painel, separados por um divisor, com o filtro no cabeçalho; abaixo de 1024 px de janela, e no celular, tudo empilha um embaixo do outro.

- **Subtítulo:** logo abaixo do título, diz o alcance do perfil e do filtro. Atendente: "Você vê só os chamados que você encerrou." Supervisor sem filtro: "Você vê os chamados do setor <setor>." Supervisor com um usuário: "Você vê os chamados que <nome> encerrou, no setor <setor>." Administrador sem filtro: "Você vê os chamados de todos os usuários." Administrador com um usuário: "Você vê os chamados que <nome> encerrou.".
- **Filtro Quem encerrou:** aparece para supervisor e administrador, com o padrão Todos. O atendente não tem filtro: vê a marca **Meus chamados**. O filtro fica no endereço e recorta a contagem do lote, o lote, o Andamento e os erros; trocá-lo volta a lista de erros para a primeira página. Um usuário que já saiu do alcance é descartado do endereço. O administrador vê os inativos marcados como "(inativo)".
- **Alerta de pausa:** só o administrador vê. No topo da tela, quando a fila está pausada, com o motivo em português, a data e a hora, o aviso de que nada se perdeu (o que faltava continua **Na fila**) e **Retomar lançamentos**, que limpa a pausa e a contagem e devolve o trabalho ao robô. O alerta sai quando a fila volta.
- **Lançamento automático:** só o administrador vê. A chave mostra o estado real, **Ligado** ou **Desligado**, e salva assim que muda, sem deploy. Durante a pausa ela continua mostrando o estado real e funcionando: a pausa e a chave são separadas, e só **Retomar lançamentos** tira a pausa. O cartão avisa que os chamados encerrados antes de ligar entram pelo lote.
- **Lançar em lote:** a data **Encerrados desde** abre vazia, e a contagem da API aparece ao lado assim que a data é escolhida ("N chamados encerrados desde DD/MM/AAAA ainda não lançados"), já dentro do alcance e do filtro. **Subir lote** fica desabilitado sem data ou com contagem zero, e a confirmação repete a contagem e a data, avisando que os já lançados não entram de novo. O atendente sobe o lote dos chamados que encerrou, o supervisor, o dos setores dele.
- **Andamento:** **Lançado**, **Erro** e **Na fila** somam todos os lançamentos do alcance e do filtro, com a barra empilhada e o total do lote; o **Lançado** inclui o **Lançado manualmente**, e **Na fila** inclui o que está **Enviando**. Atualiza sozinho a cada 5 segundos e termina com a pílula **Concluído** só quando não sobra nada **Na fila** nem **aguardando nova tentativa automática** (um erro passageiro ainda vai voltar sozinho). **Erro** soma os que esperam o **Tentar de novo** e os passageiros, que aparecem à parte como "N aguardando nova tentativa automática (Xª de 5)", com a maior tentativa só entre os que ainda voltam.
- **Lançamentos com erro:** protocolo, contato com o órgão, "Encerrado por <nome>" abaixo do contato, motivo em português, tentativas e as ações. O **Tentar de novo** aparece só para supervisor e administrador; **Lançado manualmente** fica ao lado, para quem pode marcar, e abre a mesma janela da listagem de Atendimentos. O erro de de-para mostra "—" nas tentativas (nunca chegou ao robô); os passageiros mostram a tentativa atual. No celular a tabela vira cartões. A lista usa o menu de filtro no cabeçalho: Protocolo e Contato filtram por trecho ("contém", sem diferenciar maiúsculas nem acentos), somando-se, com funil destacado, etiquetas com ✕ e "Limpar filtros", e no celular o botão "Filtros" com a contagem; Motivo, Tentativas e Ações não têm menu. A lista pagina no navegador, começando em 10 itens com escolha de 10, 20, 50 ou 100 no rodapé (exceção à regra 7 de [interface.md](interface.md), que pagina no servidor), com o mesmo rodapé do Painel; a página fica no endereço (`?pagina=`, `?tamanho=`), o filtro fica no endereço (`?protocolo=`, `?contato=`), e trocar um filtro ou o tamanho volta à página 1; a página se mantém na atualização de 5 s e quando a primeira consulta falha. Página além da última mostra a última válida, e o endereço só muda na navegação ou filtragem seguinte. Se uma ação tirar o último item da última página, a tela volta para a anterior e o endereço se ajusta na navegação seguinte. Com filtro sem resultado, a tabela mantém o cabeçalho e os menus e mostra "Nenhum lançamento encontrado."; sem erros, mostra "Nenhum lançamento com erro.". O filtro **Quem encerrou** continua no cabeçalho do painel, recortando também a contagem do lote, o lote, o Andamento e os erros. A lista chega inteira no `status`, cada erro já com quem encerrou: a tela não faz uma consulta por atendimento.
- **Recusa das ações:** quando o **Tentar de novo** ou o **Lançado manualmente** é recusado, o motivo em português aparece num aviso acima da lista de erros. O aviso sai quando o chamado daquela ação deixa a lista de erros (lançado pelo robô, por exemplo) ou quando outra ação do painel dá certo — um **Tentar de novo**, um **Lançado manualmente**, um lote, a chave do automático ou o **Retomar lançamentos** —, em vez de ficar na tela até a próxima tentativa. Se a recusa vier da janela do **Lançado manualmente**, ela aparece depois que a janela fecha.
- **Estados:** carregando com esqueletos, nada lançado ainda, concluído sem erros e erro de rede (aviso com **Tentar de novo** e os últimos números marcados como desatualizados).

## Situação na listagem de Atendimentos

Na lista de **Atendimentos**, o administrador e o supervisor do setor do chamado veem a coluna **Status no legado**, a última, com filtro no menu do cabeçalho e sem ordenação nesta versão. O atendente vê a coluna **só nos chamados que ele encerrou**, com as ações **Lançado manualmente** e, em **Erro**, **Tentar de novo**, sem **Colocar na fila**. A API manda o bloco `legacyLaunch` ao supervisor que atua no setor do chamado, ao administrador e ao atendente quando ele é quem encerrou; ver o chamado pela cadeia de transferências não amplia essa permissão. O bloco diz se o usuário pode tentar de novo (`canRetry`), para a linha não oferecer um botão que a API recusaria com `403`. A listagem usa a largura da janela, como Chamados: com as dez colunas do administrador, a tabela cabe a partir de 1620 px e, abaixo disso, rola na horizontal; no celular ela vira cartões, com o status no fim.

Cada linha mostra um dos sete estados de apresentação, derivados da situação real do lançamento, sem um estado novo guardado:

| Estado na lista | Quando aparece | Ação |
| --- | --- | --- |
| **Não enviado** | Atendimento encerrado e resolvido, elegível, ainda sem lançamento | **Colocar na fila** (supervisor e administrador) e **Lançado manualmente**; no atendente, só **Lançado manualmente** |
| **Na fila** | Lançamento na fila do robô, sem erro | nenhuma |
| **Enviando** | O robô já reservou o lançamento, que está em curso | nenhuma |
| **Lançado** | Lançamento concluído, com "nº <número>" e a data (no mesmo dia, "Hoje" e a hora) | nenhuma; nunca oferece novo envio |
| **Lançado manualmente** | Lançamento manual, com "nº <número>" (quando houver), quem marcou e a data | **Desfazer**, para supervisor do setor e administrador |
| **Erro** | Lançamento com falha | **Tentar de novo** (supervisor, administrador e o atendente que encerrou), o motivo e **Lançado manualmente** |
| **Não se aplica** | Atendimento não elegível: cancelado, transferido na origem ou mesclado | nenhuma |

- **Colocar na fila** só aparece em **Não enviado** e faz o envio individual descrito em **Enfileirar**: o trabalho entra na fila, com a chave do automático ligada ou desligada e também com a fila pausada, e a linha passa a **Na fila** quando a API devolve o estado novo. A recusa do atendimento não elegível, do já lançado e do que está sendo lançado agora aparece como aviso na própria linha, com o motivo em português.
- **Tentar de novo** só aparece em **Erro**, para o supervisor do setor, o administrador e o atendente que encerrou o chamado, e usa as regras existentes do retry, inclusive a recusa com a fila pausada. Nessa recusa, a linha mostra "O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.".
- **Lançado manualmente** aparece em **Não enviado** e em **Erro**, para quem pode marcar, e pede o número do 4R opcional; a recusa da API — estado que não permite a marcação ou número já usado — aparece como aviso na linha, sem abrir a ficha, e a linha passa a mostrar a situação que a API devolveu. **Desfazer** aparece em **Lançado manualmente** só para o supervisor do setor e o administrador.
- A janela e o componente do status são os mesmos em todas as telas: o sétimo estado e as ações usam a mesma janela da lista de erros da tela Sistema legado, sem uma variação por tela.
- O **motivo do erro** vem do backend, em português, e abre num cartão "Motivo do erro" ao passar o mouse, ao focar pelo teclado, ao clicar ou, no celular, ao tocar; fecha ao sair, ao clicar fora e com Esc, e fica ligado ao status para o leitor de tela. Clicar no status, no cartão ou nos botões não abre a ficha; o resto da linha continua abrindo.
- A situação vem junto com a página da lista, sem uma consulta por atendimento. A coluna não ordena e o filtro dela fica no menu do cabeçalho (ver abaixo); depois de uma ação, a linha mostra a situação que a API devolveu.
- O filtro **Status no legado** fica no menu da coluna Status no legado, como lista com caixa de seleção e busca, e escolhe vários dos sete estados de uma vez; sem nada marcado, a lista é a de hoje. Aparece para os três perfis, convive com a busca e os outros filtros, fica no endereço (`?status-legado=`) e, ao aplicar ou mudar a seleção, volta à primeira página. O recorte é feito no servidor, na mesma consulta da lista, com a mesma derivação que a coluna mostra, então a contagem e as páginas saem certas. Com o filtro ativo só entram as linhas cujo status o usuário pode ver: o administrador todas, o supervisor as dos chamados do setor em que atua e o atendente só as dos chamados que ele encerrou.

## Situação na ficha do atendimento

Na ficha de um atendimento encerrado ([#421](https://github.com/gcaspp-labs/xet/issues/421)), **o supervisor do setor do chamado e o administrador** veem a situação do lançamento no 4R no topo da aba Detalhes, numa faixa no tom do estado:

- **Na fila** (neutra): "Aguardando o lançamento.", sem botão.
- **Lançado** (verde): "nº <número> em <data>", com o número e a data do legado.
- **Lançado manualmente** (verde): "nº <número> · Marcado por <nome> em <data>", com o número quando houver, quem marcou e a data. Não tem botão.
- **Erro** (vermelha): o motivo em português e o **Tentar de novo** logo abaixo. Com a fila pausada, a recusa do `retry` aparece como aviso e o caminho para retomar é Configurações › Sistema legado.

Chamado sem lançamento, aberto ou cancelado não mostra a área. O **atendente não vê nada**: a API do detalhe só devolve o bloco `legacyLaunch` (`status`, `legacyNumber`, `launchedAt`, `errorReason`, `markedBy` e `markedAt`, ou nulo) ao supervisor do setor do chamado e ao administrador; o atendente que encerrou o chamado usa o **Tentar de novo** na lista de Atendimentos, não na ficha. A exceção é a janela de mesclar em encerrado, que mostra a situação do lançamento do destino a quem mescla, inclusive ao atendente, e agora também o Lançado manualmente (spec [#681](https://github.com/gcaspp-labs/xet/issues/681)). Quem só vê o chamado pela cadeia de transferências não recebe o bloco, para a ficha não oferecer um botão que a API recusaria com `403`. O Tentar de novo chama a rota do `retry` e a ficha volta para **Na fila** sem recarregar.

## Fora do escopo / limites conhecidos

- O robô em si (a navegação da tela do legado, o contêiner e as variáveis) está descrito em [architecture.md](../architecture.md#robô-do-legado), e o roteiro manual em [pilot-validation.md](../pilot-validation.md); aqui ficam as regras que o XET aplica à fila e aos dados.
- No legado, o campo **Concluído (data e hora)** vem desabilitado mesmo com Status = Concluído; o próprio 4R o preenche ao confirmar, então o Fim do chamado do XET não chega nessa coluna.
- Pela listagem, o envio é individual: não há seleção nem envio de vários atendimentos de uma vez, e a coluna **Status no legado** não ordena nesta versão.
- O XET não confere no 4R o número informado no **Lançado manualmente**.

## Relacionado

- Dados: `legacy_launches`, `ticket_modules`, `tickets`, `contacts`, `organizations`, `sectors`, `users`, `modules`.
- Regras do encerramento: [closing.md](closing.md). Cancelamento: [cancellation.md](cancellation.md). Transferência: [transfers.md](transfers.md). Pendente e mesclagem: [queue.md](queue.md).

## Histórico

- 2026-12-02: criado com as regras de lançáveis e de-para do ticket [#416](https://github.com/gcaspp-labs/xet/issues/416), pela spec [#410](https://github.com/gcaspp-labs/xet/issues/410).
- 2026-12-03: a API interna com o robô (reservar, devolver resultado e acordar), as reservas vencidas e as novas tentativas do ticket [#417](https://github.com/gcaspp-labs/xet/issues/417).
- 2026-12-03: a API do lote, do andamento e do Tentar de novo, do ticket [#419](https://github.com/gcaspp-labs/xet/issues/419). Na revisão, a rota do lote virou `/batch`, a lista de erros passou a trazer o órgão, o `kind` e o limite de tentativas para a tela do [#420](https://github.com/gcaspp-labs/xet/issues/420), e o retry de um chamado sem lançamento passou a responder `404`.
- 2026-12-03: a tela Configurações › Sistema legado, do ticket [#420](https://github.com/gcaspp-labs/xet/issues/420): o lote, o andamento que se atualiza sozinho e os erros com o Tentar de novo. Na revisão, **Concluído** passou a exigir também nenhuma nova tentativa pendente, e a legenda "Xª de 5" passou a contar só os lançamentos que ainda voltam sozinhos (`waitingRetryAttempt` na API).
- 2026-12-03: o lançamento automático do ticket [#418](https://github.com/gcaspp-labs/xet/issues/418): a chave em Configurações › Sistema legado (`GET`/`PUT /api/legacy-launch-settings`, com `resume`) e o enfileiramento no encerramento, no registro por telefone e na mesclagem, na mesma transação e sem esperar o legado; o robô é acordado depois do commit.
- 2026-12-03: na revisão, a mesclagem de um atendimento com o lançamento já reservado pelo robô passou a ser recusada com `409`, e a conferência da reserva e o apagamento do lançamento ficaram na mesma transação; ticket [#418](https://github.com/gcaspp-labs/xet/issues/418).
- 2026-12-04: a pausa por falhas seguidas e o aviso aos administradores do ticket [#422](https://github.com/gcaspp-labs/xet/issues/422): a contagem, as regras de parada, a reserva devolvendo nada enquanto a fila está pausada e o **Retomar lançamentos** limpando a pausa e a contagem. O item fixo no sino está em [notifications.md](notifications.md), regra 19.
- 2026-12-04: a situação do lançamento na ficha do atendimento, do ticket [#421](https://github.com/gcaspp-labs/xet/issues/421): a faixa no topo de Detalhes para supervisor e administrador, o `legacyLaunch` na API do detalhe e o **Tentar de novo** aberto ao supervisor do setor do chamado. Na revisão, o bloco passou a exigir a mesma permissão do `retry` (atuar no setor do chamado), então quem só vê o chamado pela cadeia de transferências não recebe a faixa nem o botão.
- 2026-12-05: a lista de lançamentos com erro passou a paginar de 10 em 10, no navegador, com o rodapé do Painel e a página no endereço; quando um **Tentar de novo** esvazia a última página, a tela volta para a anterior. Na revisão, a página pedida deixou de cair para a 1 quando a primeira consulta falha, e o efeito que corrige o endereço passou a rodar só quando o valor muda. O backend e a chamada do `status` não mudaram. Ticket [#655](https://github.com/gcaspp-labs/xet/issues/655).
- 2026-12-08: a Solicitação passou a levar só o assunto, uma linha em branco e `Protocolo: <protocolo>`, sem mensagem do chat, sem a linha `Outros módulos` e sem a palavra "XET". O robô continua reconhecendo o formato antigo (`Protocolo XET: <protocolo>`) para não lançar de novo um chamado já lançado. Ticket [#709](https://github.com/gcaspp-labs/xet/issues/709).
- 2026-12-08: o chamado mesclado num atendimento encerrado também é não lançável; a reserva do robô no destino bloqueia a mesclagem com o aviso de envio; e a situação do lançamento do destino aparece na janela de mesclar, inclusive ao atendente. Mesclar em encerrado não cria nem reenvia lançamento. Spec [#681](https://github.com/gcaspp-labs/xet/issues/681), PRs [#688](https://github.com/gcaspp-labs/xet/pull/688), [#690](https://github.com/gcaspp-labs/xet/pull/690) e [#693](https://github.com/gcaspp-labs/xet/pull/693).
- 2026-12-08: documentação da spec [#410](https://github.com/gcaspp-labs/xet/issues/410) conferida nas PRs [#481](https://github.com/gcaspp-labs/xet/pull/481), [#626](https://github.com/gcaspp-labs/xet/pull/626), [#628](https://github.com/gcaspp-labs/xet/pull/628), [#633](https://github.com/gcaspp-labs/xet/pull/633), [#634](https://github.com/gcaspp-labs/xet/pull/634), [#636](https://github.com/gcaspp-labs/xet/pull/636), [#637](https://github.com/gcaspp-labs/xet/pull/637), [#638](https://github.com/gcaspp-labs/xet/pull/638), [#641](https://github.com/gcaspp-labs/xet/pull/641), [#642](https://github.com/gcaspp-labs/xet/pull/642), [#643](https://github.com/gcaspp-labs/xet/pull/643), [#644](https://github.com/gcaspp-labs/xet/pull/644), [#645](https://github.com/gcaspp-labs/xet/pull/645), [#650](https://github.com/gcaspp-labs/xet/pull/650) e [#651](https://github.com/gcaspp-labs/xet/pull/651); nenhuma regra de comportamento mudou. Entraram a seção **Sem lançamento duplicado** (o robô procura o protocolo antes de lançar, como já fazia, e os lançamentos manuais antigos sem nenhuma das duas linhas do protocolo não são achados), o limite do **Concluído (data e hora)** (o 4R preenche sozinho, e o Fim do XET não chega na coluna), e a nota de que o robô era outro ticket virou a referência à arquitetura e ao roteiro manual.
- 2026-12-09: a situação do lançamento na listagem de Atendimentos (coluna **Status no legado**, seis estados, **Colocar na fila** e **Tentar de novo** nas linhas, permissões e cartão do motivo do erro), o envio individual pela listagem e a seção **Enfileirar** alterada para admitir esse envio ao lado do lote. Spec [#722](https://github.com/gcaspp-labs/xet/issues/722), tickets [#726](https://github.com/gcaspp-labs/xet/issues/726), [#727](https://github.com/gcaspp-labs/xet/issues/727) e [#728](https://github.com/gcaspp-labs/xet/issues/728), PRs [#745](https://github.com/gcaspp-labs/xet/pull/745), [#747](https://github.com/gcaspp-labs/xet/pull/747) e [#749](https://github.com/gcaspp-labs/xet/pull/749). A seção dizia que os chamados encerrados antes de ligar "só entram pelo lote". Na revisão, o envio individual passou a dizer que pedir de novo um chamado que já está na fila responde sucesso e não muda nada, e que as duas mensagens de erro orientam o Tentar de novo.
- 2026-12-10: a recusa do **Tentar de novo** e a do **Lançado manualmente** na tela Configurações › Sistema legado passaram a sair do aviso quando o chamado daquela ação deixa a lista de erros ou quando outra ação do painel dá certo, em vez de ficar até a próxima tentativa. Ticket [#783](https://github.com/gcaspp-labs/xet/issues/783).
- 2026-12-10: spec [#765](https://github.com/gcaspp-labs/xet/issues/765), tickets [#767](https://github.com/gcaspp-labs/xet/issues/767) a [#773](https://github.com/gcaspp-labs/xet/issues/773) e [#782](https://github.com/gcaspp-labs/xet/issues/782), PRs [#776](https://github.com/gcaspp-labs/xet/pull/776), [#777](https://github.com/gcaspp-labs/xet/pull/777), [#778](https://github.com/gcaspp-labs/xet/pull/778), [#779](https://github.com/gcaspp-labs/xet/pull/779), [#780](https://github.com/gcaspp-labs/xet/pull/780), [#781](https://github.com/gcaspp-labs/xet/pull/781) e [#786](https://github.com/gcaspp-labs/xet/pull/786). Entraram o Lançado manualmente (seção nova, situação `manual` e a barreira contra o robô), o alcance por perfil e o filtro de usuário na API (a seção "Lote pelo administrador", agora "Lote, andamento e filtro pela API", dizia que só o administrador usava as rotas e que os outros recebiam `403`), a tela do Sistema legado nos três perfis com subtítulo, filtro, o lote e o Andamento lado a lado no desktop e "Encerrado por <nome>" nos erros (a seção "Tela do lote" dizia que só o administrador abria a tela e que a lista de erros chegava inteira no `status` "sem o backend mudar"), o sétimo estado na listagem de Atendimentos com a coluna também para o atendente nos chamados que ele encerrou (antes seis estados e o atendente sem a coluna), e o Lançado manualmente na ficha, com o pendente como **Na fila**. No texto, a situação `pending` deixou de ser chamada **A lançar** em toda a tela e passou a **Na fila**; o nome interno da API continua `pending`. Na revisão do PR [#795](https://github.com/gcaspp-labs/xet/pull/795), a regra do filtro de usuário passou a citar a recusa com `400` para um filtro inválido, e o Andamento passou a dizer que **Na fila** inclui o que está **Enviando**.
- 2026-12-10: o filtro **Status no legado** na lista de Atendimentos, do ticket [#801](https://github.com/gcaspp-labs/xet/issues/801): seleção múltipla dos sete estados, para os três perfis, no endereço, aplicado na consulta da lista e recortado pela visibilidade do status.
- 2026-12-10: o **Tentar de novo** passou a aceitar o **atendente que encerrou o chamado**, para qualquer tipo de erro, e a listagem de Atendimentos ganhou a ação **Tentar de novo** na linha em **Erro** dele, com o bloco `legacyLaunch` dizendo se o usuário pode tentar de novo (`canRetry`). Dizia que o retry era só do supervisor do setor e do administrador, com o atendente recebendo `403`, e que o atendente via só **Lançado manualmente** na coluna. A ficha do atendimento continua sem o bloco para o atendente, mesmo o que encerrou o chamado. O item do sino desse erro está em [notifications.md](notifications.md), regra 20. Ticket [#802](https://github.com/gcaspp-labs/xet/issues/802).
- 2026-12-12: em **Lançamentos com erro**, a página além da última passou a mostrar a válida, com o endereço corrigido só na navegação ou filtragem seguinte, e a volta para a página anterior quando uma ação esvazia a última ajusta o endereço na navegação seguinte; spec [#816](https://github.com/gcaspp-labs/xet/issues/816), PR [#824](https://github.com/gcaspp-labs/xet/pull/824). A seção dizia "Se uma ação tirar o último item da última página, a tela volta para a anterior.".
- 2026-12-15: na lista de **Atendimentos**, a coluna **Status no legado** ganhou filtro no menu do cabeçalho (lista com caixa de seleção e busca, no `?status-legado=`), sem ordenação; em **Lançamentos com erro**, Protocolo e Contato ganharam filtro no cabeçalho, com funil, etiquetas, "Limpar filtros", botão "Filtros" no celular e paginação de 10, 20, 50 ou 100 no navegador, com "Quem encerrou" mantido no cabeçalho do painel; spec [#835](https://github.com/gcaspp-labs/xet/issues/835), tickets [#837](https://github.com/gcaspp-labs/xet/issues/837), [#845](https://github.com/gcaspp-labs/xet/issues/845) e [#852](https://github.com/gcaspp-labs/xet/issues/852), PRs [#846](https://github.com/gcaspp-labs/xet/pull/846), [#851](https://github.com/gcaspp-labs/xet/pull/851), [#866](https://github.com/gcaspp-labs/xet/pull/866) e [#869](https://github.com/gcaspp-labs/xet/pull/869). As seções diziam: "O filtro **Status no legado** fica na barra de filtros e escolhe vários dos sete estados de uma vez; sem nada marcado, a lista é a de hoje." e "A lista pagina no navegador, de 10 em 10 (exceção à regra 7 de [interface.md](interface.md)), com o mesmo rodapé do Painel; a página fica no endereço (regra 9) e se mantém na atualização de 5 s e quando a primeira consulta falha.".
