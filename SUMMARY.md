# Verificação run-20261231-233709

- Commit: `3760223df12a2b06846106a439b2b36cc6e2b5db` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2026-12-31 23:37:09 -0300
- Resumo gerado em: 2027-01-01 00:01:58 -0300
- WhatsApp: simulado pelo adaptador falso; nada aqui prova o WhatsApp real.

## Fluxos do mapa

| Fluxo | Resultado | Passos | Evidência |
| --- | --- | --- | --- |
| atendimentos-message-revisions | NÃO PROVADO: não percorrido nesta execução | 0 | |
| chave-automatico | NÃO PROVADO: não percorrido nesta execução | 0 | |
| close | NÃO PROVADO: não percorrido nesta execução | 0 | |
| connection | NÃO PROVADO: não percorrido nesta execução | 0 | |
| consult-closed-tickets | NÃO PROVADO: não percorrido nesta execução | 0 | |
| contact-photo | NÃO PROVADO: não percorrido nesta execução | 0 | |
| contatos | PASSOU | 7 | `evidence/contatos/` |
| conversas-menu | PASSOU | 4 | `evidence/conversas-menu/` |
| edit-delete-messages-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| edit-delete-sent-message | NÃO PROVADO: não percorrido nesta execução | 0 | |
| em-atendimento-painel | NÃO PROVADO: não percorrido nesta execução | 0 | |
| filtro-setor-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| final-routes | PASSOU | 6 | `evidence/final-routes/` |
| foco-por-mouse | NÃO PROVADO: não percorrido nesta execução | 0 | |
| historico-do-contato-na-tela-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| instalar-como-app | PASSOU | 6 | `evidence/instalar-como-app/` |
| lancamento-em-lote | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclado-no-atendimento | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclar-encerrado-em-pendente | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclar-novo-em-encerrado | NÃO PROVADO: não percorrido nesta execução | 0 | |
| message-revisions | NÃO PROVADO: não percorrido nesta execução | 0 | |
| pendente-retomada | NÃO PROVADO: não percorrido nesta execução | 0 | |
| receive-and-assign | PASSOU | 12 | `evidence/receive-and-assign/` |
| reply | PASSOU | 14 | `evidence/reply/` |
| status-e-envio-individual-em-atendimentos | NÃO PROVADO: não percorrido nesta execução | 0 | |
| transcricao-de-audio | NÃO PROVADO: não percorrido nesta execução | 0 | |
| transfer | NÃO PROVADO: não percorrido nesta execução | 0 | |
| anonimo-falha-login (fora do mapa) | PASSOU | 5 | `evidence/anonimo-falha-login/` |
| retry-custo (fora do mapa) | FALHOU | 9 | `evidence/retry-custo/` |
| rotas-firefox (fora do mapa) | PASSOU | 4 | `evidence/rotas-firefox/` |
| rotas-registradas (fora do mapa) | FALHOU | 4 | `evidence/rotas-registradas/` |

## Leitura das duas jornadas marcadas como FALHOU (defeitos da sonda de QA, não do produto)

- `rotas-registradas`: a matriz Chromium terminou (210 combinações head x base, 0 divergências). A etapa Firefox estourou `waitForLoadState('networkidle')`. Substituída por `rotas-firefox`, que registra as pendências: o estouro se repetiu em 4 casos, todos sem requisição pendente e com o login renderizado; 84 combinações, 0 divergências.
- `retry-custo`: retry (24 de 24) e custo concluídos. Os 12 casos anônimos falharam por erro do roteiro (esperava `/chamados` como home do atendente, que é `/atendimentos`, e chamava `continue` depois de `unroute`). Corrigidos em `anonimo-falha-login`: 12 de 12. A saída 124 é o limite de 600 s da jornada, atingido depois da medição.

## Ambiente

O `docker` não respondia neste shell (sem o grupo `docker` no processo). O banco da instância e o WebKit (`mcr.microsoft.com/playwright:v1.64.1-noble`) rodaram em Podman sem root, por um atalho `docker` fora do repositório. Nenhum arquivo versionado foi alterado.

## Custo (mediana de 7, Chromium, vite preview HTTP/1.1, cache desligado, base 4e9a9d76)

| Rede | Entrada | Base ms | Head ms | Base gzip JS | Head gzip JS |
|---|---|---|---|---|---|
| sem limite | chamado assumido | 245 | 273 | 478621 | 466658 |
| sem limite | /login | 267 | 95 | 478621 | 185242 |
| sem limite | / | 240 | 98 | 478621 | 185242 |
| sem limite | link parametrizado sem sessão | 243 | 95 | 478621 | 466658 |
| sem limite | /contatos/abc sem sessão | 242 | 100 | 478621 | 185242 |
| 100 ms 10 Mbit | chamado assumido | 1423 | 1434 | 478621 | 466658 |
| 100 ms 10 Mbit | /login | 917 | 444 | 478621 | 185242 |
| 100 ms 10 Mbit | / | 919 | 926 | 478621 | 185242 |
| 100 ms 10 Mbit | link parametrizado sem sessão | 920 | 923 | 478621 | 466658 |
| 100 ms 10 Mbit | /contatos/abc sem sessão | 923 | 927 | 478621 | 185242 |
| 300 ms 1,6 Mbit | chamado assumido | 4717 | 4653 | 478621 | 466658 |
| 300 ms 1,6 Mbit | /login | 3720 | 2131 | 478621 | 185242 |
| 300 ms 1,6 Mbit | / | 3697 | 2129 | 478621 | 185242 |
| 300 ms 1,6 Mbit | link parametrizado sem sessão | 3698 | 2127 | 478621 | 466658 |
| 300 ms 1,6 Mbit | /contatos/abc sem sessão | 3701 | 2129 | 478621 | 185242 |

## Fica para a verificação manual ou sem cobertura nestas jornadas

- atendimentos-message-revisions: [não coberto] Setor sem acesso (a API responde 403), temas claro e escuro e alto contraste, e a ordem completa de edições intercaladas entre o XET e o celular do setor (testes ponta a ponta em `frontend/e2e/atendimentos-message-changes.spec.ts` e `message-edit-delete.spec.ts`, e integração em `backend/internal/features/helpdesk/message_versions_test.go`).
- atendimentos-message-revisions: [manual] A mesma consulta depois de uma edição ou exclusão real recebida pelo Whatsmeow.
- chave-automatico: [não coberto] O alerta de pausa e o botão **Retomar lançamentos** (#422); a jornada grava a pausa pelo banco.
- chave-automatico: [não coberto] O enfileiramento no encerramento, no telefone e na mesclagem: fica nos testes de integração e no `legacy-launch.spec.ts`.
- close: [não coberto] Correção de chamado encerrado (`correction.spec.ts`).
- close: [não coberto] Cancelamento de chamado em atendimento e as permissões do cancelamento (`closing.spec.ts`).
- close: [não coberto] Trocar o órgão só para este chamado, no formulário (`closing.spec.ts`).
- connection: [não coberto] Aparelho que não pôde ser avisado ao desvincular (`connection.spec.ts`).
- connection: [não coberto] Volta da conexão ao reiniciar o serviço (`TestConnectionSurvivesRestart`, só integração).
- connection: [manual] Ler o QR code real com o celular do setor.
- connection: [manual] O QR code real trocando sozinho a cada 20 segundos.
- connection: [manual] O celular mostrando "Central de Atendimento" em vez de "Outro dispositivo".
- connection: [manual] Reiniciar o serviço e ver o número voltar sem novo QR code.
- connection: [manual] Desvincular pelo celular e pela tela, com o aparelho sumindo do celular.
- consult-closed-tickets: [não coberto] Paginação, ordem pelas demais colunas e correção do atendimento na ficha (`atendimentos.spec.ts`, `correction.spec.ts`).
- consult-closed-tickets: [não coberto] Abas Detalhes e Histórico da ficha e o chamado anterior de uma transferência (`ficha-atendimento.spec.ts`; o chamado anterior também está em `transfer`).
- contact-photo: [não coberto] A troca da foto no WhatsApp e a nova busca depois de 24 horas, com o `?v=` novo no endereço da imagem (`contact-photo.spec.ts`).
- contact-photo: [não coberto] A foto grande aberta pelo "Cadastrar contato" da conversa e o foco preso na janela (`contact-photo.spec.ts`).
- contact-photo: [manual] A foto real vinda do WhatsApp, inclusive contato que esconde a foto: depende do WhatsApp real, não do adaptador falso.
- contatos: [não coberto] Contato sem telefone, contato sem órgão, contato sem setor e órgão sem CNPJ na lista (`directory.spec.ts`, `start-conversation.spec.ts`).
- contatos: [não coberto] Abrir a lista já com chamado no setor e o chamado que surge enquanto a mensagem é escrita (`start-conversation.spec.ts`).
- contatos: [não coberto] Os tamanhos de texto Padrão, Grande e Maior pelo menu (`directory.spec.ts` e `accessibility.spec.ts`).
- conversas-menu: [não coberto] Listar só os chamados próprios, ordenar por atividade e trocar de chamado (`conversas.spec.ts`).
- conversas-menu: [manual] Receber e responder pelo WhatsApp real.
- edit-delete-messages-chamados: [não coberto] Resultado incerto do WhatsApp na tela, prazo de 15 minutos e de exclusão para todos, mensagem enviando ou com falha, áudio, temas, teclado, confirmação duplicada, prévia na lista (inclusive excluir para todos), citação em preparo que some quando a mensagem citada é excluída, supervisor já conectado, mensagem do celular sem menu e perda de responsável durante a edição (testes ponta a ponta em `frontend/e2e/message-edit-delete.spec.ts`).
- edit-delete-messages-chamados: [manual] Edição de texto e legenda e exclusão para todos chegando num celular real pelo Whatsmeow.
- edit-delete-sent-message: [não coberto] Prazo de 15 minutos, prazo da exclusão para todos, mensagem enviando ou com falha, áudio, eco, reinício, resultado incerto, concorrência com encerramento e transferência, prévia da lista escondida (testes de integração em `backend/internal/features/helpdesk/message_actions_test.go`).
- edit-delete-sent-message: [manual] Edição de texto e legenda e exclusão para todos chegando num celular real pelo Whatsmeow.
- em-atendimento-painel: [não coberto] Seletor Setor do administrador, supervisor e atendente no recorte do setor, paginação de 5 com altura fixa e quatro abas cabendo no painel de 320px e no celular nos três tamanhos de texto (`conversas.spec.ts`, `historico-contato.spec.ts`).
- filtro-setor-chamados: [não coberto] Atendente e supervisor não veem o seletor nem escrevem `?setor` no endereço, e o atendente vê só o próprio setor (`frontend/e2e/conversas-setor.spec.ts`).
- filtro-setor-chamados: [não coberto] O Novo chamado aberto com um setor escolhido mantém o setor no endereço do chamado criado, e a janela não oferece setor inativo (`frontend/e2e/conversas-setor.spec.ts`, `frontend/e2e/conversas-nova.spec.ts`).
- filtro-setor-chamados: [não coberto] As abas no celular mostram as contagens só do setor escolhido (`frontend/e2e/conversas-setor.spec.ts`).
- filtro-setor-chamados: [não coberto] Sair do chamado por encerrar, devolver à fila, transferir ou cancelar volta com `?setor` no mesmo setor (`frontend/e2e/conversas-setor.spec.ts`).
- final-routes: [não coberto] `/atendimentos/<id>` de chamado ativo, sem acesso (403), e o item do menu ativo em cada caso (`rotas.spec.ts`).
- final-routes: [não coberto] Endereços desconhecidos sem sessão, que vão para o login (`rotas.spec.ts`).
- historico-do-contato-na-tela-chamados: [não coberto] A paginação de 20 com "Carregar mais" num contato com mais de 20 encerrados resolvidos (`historico-contato.spec.ts` cobre).
- historico-do-contato-na-tela-chamados: [não coberto] O filtro de setores do usuário e o administrador vendo todos.
- historico-do-contato-na-tela-chamados: [não coberto] Áudio sem transcrição concluída não casa pela transcrição (`TestContactHistorySearchSkipsUnfinishedTranscriptions` e `TestContactHistorySearchSkipsTranscriptionOfDeletedAudio`, só integração).
- historico-do-contato-na-tela-chamados: [não coberto] A janela Visualizar aberta para chamado em andamento (uso futuro da aba Em atendimento) (`historico-contato.spec.ts` cobre com a resposta da API substituída).
- instalar-como-app: [não coberto] Instalar de verdade no Chrome e no Edge, pelo Cloudflare Access, e adicionar à tela inicial de um celular Android e de um iPhone: só na conferência manual, em `docs/pilot-validation.md`.
- instalar-como-app: [não coberto] A janela própria do app, o nome e o ícone na barra de tarefas: só na conferência manual.
- lancamento-em-lote: [não coberto] Erro passageiro (`unavailable`/`unknown_result`) na legenda "N aguardando nova tentativa automática (Xª de 5)": a jornada não deixa um lançamento nesse estado.
- lancamento-em-lote: [não coberto] O alerta de pausa e o botão **Retomar lançamentos** (#422), que entram nesta tela no ticket deles.
- lancamento-em-lote: [não coberto] A rota protegida para supervisor e atendente está em `frontend/e2e/legacy-launch.spec.ts`, não na jornada, porque a jornada entra só como administrador.
- mesclar-encerrado-em-pendente: [não coberto] O atendimento cancelado também mescla, herdando o motivo do cancelamento no registro de A: fica nos testes de `frontend/e2e/mesclar-em-pendente.spec.ts`.
- mesclar-encerrado-em-pendente: [não coberto] A corrida de alguém retomar o pendente escolhido antes da mesclagem, e as recusas (transferido, já mesclado, sem permissão de correção, sem pendente do contato): também nos testes de `frontend/e2e/mesclar-em-pendente.spec.ts` e nos testes do backend.
- mesclar-novo-em-encerrado: [não coberto] Outro atendimento encerrado com a janela aberta, a recusa do robô (`409`), a recusa de quem não é o responsável, o chamado que saiu da Fila, o destino que deixou de ser elegível e a resolução inválida: ficam nos testes de `frontend/e2e/fila-mesclar-em-encerrado.spec.ts`, `frontend/e2e/mesclar-em-encerrado.spec.ts` e do backend.
- mesclar-novo-em-encerrado: [não coberto] As situações **Erro** e **Sem lançamento** do destino e a mesclagem no celular, no tema escuro e com texto maior: também nos testes de tela (`mesclar-em-encerrado.spec.ts`, `fila-mesclar-em-encerrado.spec.ts`).
- mesclar-novo-em-encerrado: [não coberto] O destino que recebe a mesclagem não conta como encerrado nem como cancelado no Dashboard: fica nos testes do backend e de `frontend/e2e/dashboard.spec.ts`.
- message-revisions: [não coberto] Edição de legenda, edição e exclusão pelo celular do setor, evento antes da original, chamado encerrado e isolamento por setor (testes de integração em `backend/internal/features/helpdesk/message_changes_test.go`).
- message-revisions: [manual] Edição e exclusão feitas num celular real chegando pelo Whatsmeow.
- pendente-retomada: [não coberto] Recusas (retomar sem permissão, pendente de outro contato ou setor, chamado devolvido à fila antes do retomar) e a atualização ao vivo para quem só assiste: ficam nos testes de `frontend/e2e/pendente.spec.ts`.
- pendente-retomada: [não coberto] Aviso de pendentes no sino de notificações, que está fora do escopo da spec #332.
- receive-and-assign: [não coberto] Assumir pela lista da tela do chamado, sem mudar de tela (`conversation.spec.ts`).
- receive-and-assign: [não coberto] Vários chamados com a mesma pessoa, sem limite (`conversas.spec.ts`).
- receive-and-assign: [não coberto] Aviso de queda do tempo real e volta automática (`conversas.spec.ts`).
- receive-and-assign: [não coberto] Grupos ignorados e mensagem enviada pelo celular do setor (só testes de integração).
- receive-and-assign: [manual] Mensagem real do WhatsApp chegando à fila de Chamados sem recarregar.
- receive-and-assign: [manual] Mensagem real em grupo não aparece; resposta pelo celular do setor aparece no chamado.
- reply: [não coberto] Histórico dos chamados do contato, na ficha do atendimento (`ficha-atendimento.spec.ts`).
- reply: [não coberto] Áudio gravado, imagens, vídeos e mídias recebidas (`media.spec.ts`).
- reply: [não coberto] Mensagens `pending` marcadas como `failed` ao reiniciar o serviço (só testes de integração).
- reply: [manual] Texto, imagem e PDF chegando ao celular do contato.
- reply: [manual] "Entregue" e "Lida" pelos recibos reais do WhatsApp.
- reply: [manual] Reenvio depois de falha sem duplicar no celular.
- reply: [manual] Áudio gravado chegando como mensagem de voz, com a duração certa.
- status-e-envio-individual-em-atendimentos: [não coberto] A recusa de permissão na API para atendente e supervisor de outro setor está em testes de integração do backend, não nesta jornada.
- status-e-envio-individual-em-atendimentos: [não coberto] A atualização da linha depois do trabalho do robô usa o mesmo mecanismo da lista; a jornada recarrega a tela para ver o novo estado, porque não há consulta periódica nova.
- transcricao-de-audio: [não coberto] Áudio enviado pelo atendente, mensagem apagada e mídia indisponível não mostram
- transcricao-de-audio: [não coberto] O texto e o botão no detalhe do atendimento encerrado (`frontend/e2e/transcricao.spec.ts`).
- transcricao-de-audio: [manual] A transcrição de um áudio real, com o Whisper no servidor: tempo e memória ficam
- transfer: [não coberto] Devolver à fila (`return.spec.ts`).
- transfer: [não coberto] Abrir o chamado anterior pelo destino, sem poder agir nela (`transfer-sector.spec.ts`).
- transfer: [não coberto] Contato com órgão principal: o chamado chega ao destino com esse órgão (regra 14; `TestSectorTransferTakesTheMainOrganizationOfTheContact`).
- transfer: [não coberto] Transferência sem motivo e quadro de origem de uma transferência antiga, com assunto e resolução (`transfer-sector.spec.ts`).
- transfer: [não coberto] Recusa da transferência para um setor onde o contato já tem chamado aberto (`transfer-sector.spec.ts` e testes de integração).
- transfer: [manual] Primeira mensagem do destino chegando ao celular do contato pelo número do destino. Exige um segundo número de teste.

## Sinais do backend

- Linhas de erro no log do backend: 3, sendo 3 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20261231-233709/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 26440 29090 29091 26173 livres.
- Evidências preservadas: 67 arquivo(s) em .verify-app/runs/run-20261231-233709/evidence.

## Detalhe de cada jornada

## Jornada anonimo-falha-login: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T03:00:23.410Z, duração 11 s.

#### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (434 ms)
2. ok: chromium: link direto sem sessão com módulo falhando ou preso, depois login (2267 ms)
3. ok: firefox: link direto sem sessão com módulo falhando ou preso, depois login (4085 ms)
4. ok: webkit: link direto sem sessão com módulo falhando ou preso, depois login (3048 ms)
5. ok: Nenhum cenário falhou (1 ms)

#### Estado final observado

Anônimo com módulo falhando ou preso, depois login:

```json
[
  {
    "engine": "chromium",
    "name": "anonimo parametrizada",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "chromium",
    "name": "anonimo estatica",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "chromium",
    "name": "anonimo parametrizada",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "chromium",
    "name": "anonimo estatica",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo parametrizada",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo estatica",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo parametrizada",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo estatica",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo parametrizada",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo estatica",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo parametrizada",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo estatica",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  }
]
```

## Jornada contatos: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:39.405Z, duração 4 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (325 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (206 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (129 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (595 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (339 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1587 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (176 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "atendente1.659406872@verify.test",
    "sector_id": 7
  },
  {
    "protocol": "2026-000010",
    "status": "in_progress",
    "assignee": "admin.659411127@verify.test",
    "sector_id": 7
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 659406872:*\nBom dia, seu chamado foi aberto na verificação 659407876."
  },
  {
    "body": "*Administrador 659407876:*\nBom dia, falei com a câmara na verificação 659407876."
  }
]
```

## Jornada conversas-menu: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:28.471Z, duração 2 s.

#### Passos

1. ok: Preparar setor e atendente (296 ms)
2. ok: Abrir Chamados pelo menu (131 ms): `01-conversas-vazia.png`
3. ok: Abrir um chamado e conferir os temas (1103 ms): `02-fila-com-chamado.png`, `03-conversa-claro.png`, `04-conversa-escuro.png`, `05-conversa-alto-contraste.png`
4. ok: Estado final do setor (90 ms)

#### Estado final observado

Chamados em atendimento no setor:

```json
{
  "quantidade": 1
}
```

## Jornada final-routes: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:25.133Z, duração 3 s.

#### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (616 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (707 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (272 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (511 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (260 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (135 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "status": "closed",
    "closure_type": "resolved"
  },
  {
    "status": "queued",
    "closure_type": null
  }
]
```

## Jornada instalar-como-app: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:43.514Z, duração 1 s.

#### Passos

1. ok: Preparar um setor com um atendente (367 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (59 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (70 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (55 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (186 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (95 ms)

#### Estado final observado

Guardado no aparelho:

```json
{
  "caches": [],
  "controlling": true,
  "serviceWorkers": [
    "/sw.js"
  ]
}
```

Chamados do setor (banco):

```json
[]
```

## Jornada receive-and-assign: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:30.802Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, dois atendentes e um supervisor (515 ms)
2. ok: Atendente entra na tela Chamados e vê a fila vazia (72 ms): `01-fila-vazia.png`
3. ok: Mensagem de número desconhecido entra na fila sem recarregar (104 ms): `02-mensagem-na-fila.png`
4. ok: Reentrega da mesma mensagem não gera efeito (118 ms)
5. ok: Segunda mensagem entra no mesmo chamado, sem abrir outro (146 ms): `03-mesmo-chamado.png`
6. ok: Atendente assume pela fila e cai no chamado (176 ms): `04-conversa-assumida.png`
7. ok: Colega com a tela desatualizada perde a disputa e é avisada (96 ms): `05-disputa-perdida.png`
8. ok: Duas pessoas assumindo ao mesmo tempo: só uma consegue (208 ms)
9. ok: Em Meus chamados o chamado está com o responsável, fora da fila (146 ms): `06-meus-chamados.png`
10. ok: Atendente assume outro chamado pela fila, sem chamado aberto (220 ms): `07-assumido-pela-fila.png`
11. ok: Outro setor não vê a fila nem abre o chamado (769 ms): `08-outro-setor-nao-ve.png`
12. ok: Estado final no banco (479 ms)

#### Estado final observado

Disputa simultânea: respostas HTTP e auditoria:

```json
{
  "respostas": [
    200,
    409
  ],
  "registrosDeAuditoria": 1
}
```

Outro setor pedindo o chamado pela API:

```json
{
  "http": 403
}
```

Chamado:

```json
{
  "protocol": "2026-000005",
  "status": "in_progress",
  "assignee": "Atendente1 650803840",
  "has_assigned_at": true
}
```

Auditoria do chamado:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 650803840"
  }
]
```

Mensagens e chamados abertos do contato:

```json
{
  "mensagens": 2,
  "chamadosAbertos": 1
}
```

## Jornada reply: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:35.151Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (345 ms)
2. ok: Sem assumir, não há como responder (342 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (105 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (236 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (130 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (322 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (48 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (162 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (178 ms)
10. ok: Pela API, quem não é responsável também é recusado (183 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (222 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (449 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (200 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (97 ms)

#### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 11,
  "linhas": 1
}
```

Resposta indevida pela API:

```json
{
  "http": 403,
  "mensagensAlteradas": 0
}
```

Mensagens do chamado:

```json
[
  {
    "direction": "inbound",
    "origin": "customer",
    "type": "text",
    "status": null,
    "body": "Preciso do contracheque",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "read",
    "body": "*Atendente1 655152331:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 655152331:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 655152331:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 655152331:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```

## Jornada retry-custo: FALHOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:50:14.006Z, duração 600 s.

#### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (345 ms)
2. ok: chromium: falha, segunda falha e recuperação na mesma aba (5908 ms): `01-falha-navegacao-admin.png`, `02-falha-link-app.png`, `03-falha-link-admin.png`, `04-falha-invalido-com-prefixo.png`
3. ok: chromium: link direto sem sessão com módulo falhando ou preso, depois login (31750 ms)
4. ok: firefox: falha, segunda falha e recuperação na mesma aba (7488 ms)
5. ok: firefox: link direto sem sessão com módulo falhando ou preso, depois login (33018 ms)
6. ok: webkit: falha, segunda falha e recuperação na mesma aba (7333 ms): `05-recuperado-webkit-navegacao-admin.png`, `06-recuperado-webkit-link-app.png`, `07-recuperado-webkit-link-admin.png`, `08-recuperado-webkit-invalido-com-prefixo.png`
7. ok: webkit: link direto sem sessão com módulo falhando ou preso, depois login (32256 ms)
8. ok: Custo: bytes por entrada e primeira abertura head x base (479143 ms)
9. FALHOU: Nenhum cenário falhou (3 ms)

#### Falha

```text
Error: expect(received).toEqual(expected) // deep equality

- Expected  -  1
+ Received  + 86

- Array []
+ Array [
+   Object {
+     "engine": "chromium",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "chromium",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "chromium",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "chromium",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+ ]
    at captureRawStack (frontend/node_modules/playwright-core/lib/coreBundle.js:9282:17)
    at callMatcherAsStep (frontend/node_modules/playwright/lib/matchers/expect.js:13316:57)
    at Object.toEqual (frontend/node_modules/playwright/lib/matchers/expect.js:13308:23)
    at .verify-app/runs/run-20261231-233709/retry-custo.mjs:173:90
    at Journey.step (scripts/verify/scripts/journey-lib.mjs:163:27)
    at .verify-app/runs/run-20261231-233709/retry-custo.mjs:173:11
    at async journey (scripts/verify/scripts/journey-lib.mjs:561:5)
    at async file://.verify-app/runs/run-20261231-233709/retry-custo.mjs:16:1
```

Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:

```text
               total       usada       livre    compart.  buff/cache  disponível
Mem.:          15412        8702        1723        1075        7060        6709
Swap:           7705        6676        1029

procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0 6836944 1764948  668 7229516   3   70   342  1791 3642    4  1  1 98  0  0  0
 0  0 6836944 1764956  668 7229096   0    0     0     0 1640 2290  0  0 100 0  0  0
```

#### Estado final observado

Retry e falhas:

```json
{
  "total": 36,
  "ok": 24,
  "falhas": [
    {
      "engine": "chromium",
      "name": "anonimo parametrizada",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "chromium",
      "name": "anonimo estatica",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "chromium",
      "name": "anonimo parametrizada",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "chromium",
      "name": "anonimo estatica",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "firefox",
      "name": "anonimo parametrizada",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "firefox",
      "name": "anonimo estatica",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "firefox",
      "name": "anonimo parametrizada",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "firefox",
      "name": "anonimo estatica",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "webkit",
      "name": "anonimo parametrizada",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "webkit",
      "name": "anonimo estatica",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "webkit",
      "name": "anonimo parametrizada",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "webkit",
      "name": "anonimo estatica",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    }
  ]
}
```

Custo (mediana de 7, HTTP/1.1 do vite preview, cache desligado):

```json
[
  {
    "rede": "sem limite",
    "entrada": "chamado assumido",
    "base": {
      "ms": 245,
      "faixa": "240–254",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 273,
      "faixa": "265–297",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "sem limite",
    "entrada": "/login",
    "base": {
      "ms": 267,
      "faixa": "257–286",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 95,
      "faixa": "91–103",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "sem limite",
    "entrada": "/",
    "base": {
      "ms": 240,
      "faixa": "225–260",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 98,
      "faixa": "93–103",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "sem limite",
    "entrada": "link parametrizado sem sessão",
    "base": {
      "ms": 243,
      "faixa": "231–250",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 95,
      "faixa": "92–105",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "sem limite",
    "entrada": "/contatos/abc sem sessão",
    "base": {
      "ms": 242,
      "faixa": "231–260",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 100,
      "faixa": "96–104",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "chamado assumido",
    "base": {
      "ms": 1423,
      "faixa": "1418–1429",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 1434,
      "faixa": "1431–1439",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "/login",
    "base": {
      "ms": 917,
      "faixa": "911–922",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 444,
      "faixa": "441–953",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "/",
    "base": {
      "ms": 919,
      "faixa": "914–921",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 926,
      "faixa": "924–929",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "link parametrizado sem sessão",
    "base": {
      "ms": 920,
      "faixa": "916–922",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 923,
      "faixa": "918–932",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "/contatos/abc sem sessão",
    "base": {
      "ms": 923,
      "faixa": "913–932",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 927,
      "faixa": "919–935",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "chamado assumido",
    "base": {
      "ms": 4717,
      "faixa": "4639–4721",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 4653,
      "faixa": "4646–4657",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "/login",
    "base": {
      "ms": 3720,
      "faixa": "3690–3742",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2131,
      "faixa": "2123–2134",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "/",
    "base": {
      "ms": 3697,
      "faixa": "3691–3707",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2129,
      "faixa": "2118–2140",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "link parametrizado sem sessão",
    "base": {
      "ms": 3698,
      "faixa": "3632–3716",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2127,
      "faixa": "2119–2141",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "/contatos/abc sem sessão",
    "base": {
      "ms": 3701,
      "faixa": "3642–3711",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2129,
      "faixa": "2126–2134",
      "js": 3,
      "gzip": 185242
    }
  }
]
```

## Jornada rotas-firefox: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:48:00.045Z, duração 54 s.

#### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (333 ms)
2. ok: Preparar sessões: anônimo, vencida, atendente, supervisor, administrador (281 ms)
3. ok: Matriz Firefox sem sessão: 84 combinações (52901 ms)
4. ok: Sem divergências (4 ms)

#### Estado final observado

Firefox sem sessão:

```json
{
  "combinacoes": 84,
  "divergencias": [],
  "networkidleEstourado": [
    {
      "target": "/contatos/abc",
      "state": "anonimo",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/rolldown-runtime-XKyaHtl9.js",
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    },
    {
      "target": "/admin/legado/x",
      "state": "anonimo",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "x http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg NS_BINDING_ABORTED",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    },
    {
      "target": "/dashboard",
      "state": "vencida",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/assets/lazy-app-CJrSoASf.js",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    },
    {
      "target": "/chamados/",
      "state": "vencida",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/assets/lazy-app-CJrSoASf.js",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    }
  ]
}
```

## Jornada rotas-registradas: FALHOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:37:24.971Z, duração 190 s.

#### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (368 ms)
2. ok: Preparar sessões: anônimo, vencida, atendente, supervisor, administrador (302 ms)
3. ok: Matriz Chromium head x base: 210 combinações (140177 ms)
4. FALHOU: Matriz Firefox sem sessão: 84 combinações (46932 ms)

#### Falha

```text
page.waitForLoadState: Timeout 30000ms exceeded.
    at visit (.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:77:16)
    at async file://.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:95:20
    at async file://.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:89:91
    at async pool (.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:89:5)
    at async matrix (.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:94:5)
    at async Journey.step (scripts/verify/scripts/journey-lib.mjs:163:21)
    at async file://.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:121:14
    at async journey (scripts/verify/scripts/journey-lib.mjs:561:5)
    at async file://.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:15:1
```

Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:

```text
               total       usada       livre    compart.  buff/cache  disponível
Mem.:          15412        9662         538        1731        7936        5750
Swap:           7705        6053        1652

procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 2  0 6198708 551408   668 8126188   3   64   334  1774 3642    4  1  1 98  0  0  0
 0  0 6198708 643048   668 8126056   0    0    16   236 4724 4214  2  1 97  0  0  0
 0  0 6198708 643840   668 8127516   0    0   112  4080 2792 3761  0  1 99  0  0  0
```

#### Estado final observado

Chromium: combinações e divergências:

```json
{
  "combinacoes": 210,
  "divergencias": []
}
```
