# Verificação run-20261231-184806

- Commit: `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2026-12-31 18:48:06 -0300
- Resumo gerado em: 2026-12-31 19:12:10 -0300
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
| carregamento-medicao-http2 (fora do mapa) | PASSOU | 5 | `evidence/carregamento-medicao-http2/` |
| qa-auth-form (fora do mapa) | PASSOU | 9 | `evidence/qa-auth-form/` |
| qa-e2e-ci (fora do mapa) |  | 0 | `evidence/qa-e2e-ci/` |
| qa-foco-rascunho (fora do mapa) | PASSOU | 13 | `evidence/qa-foco-rascunho/` |
| qa-inicio (fora do mapa) | PASSOU | 14 | `evidence/qa-inicio/` |
| qa-login (fora do mapa) | PASSOU | 17 | `evidence/qa-login/` |
| qa-midia-preparo (fora do mapa) | PASSOU | 5 | `evidence/qa-midia-preparo/` |
| qa-pwa-expirado (fora do mapa) | PASSOU | 5 | `evidence/qa-pwa-expirado/` |
| qa-raiz (fora do mapa) | PASSOU | 1 | `evidence/qa-raiz/` |
| qa-webkit-retry (fora do mapa) | PASSOU | 13 | `evidence/qa-webkit-retry/` |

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

- Linhas de erro no log do backend: 9, sendo 9 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20261231-184806/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 26440 29090 29091 26173 livres.
- Evidências preservadas: 149 arquivo(s) em .verify-app/runs/run-20261231-184806/evidence.

## Detalhe de cada jornada

## Jornada carregamento-medicao-http2: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:55:36.424Z, duração 325 s.

#### Passos

1. ok: Preparar setor e chamado (309 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1417 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (33749 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (73450 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (216101 ms)

#### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 479133,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185059,
    "jsPedidos": 3,
    "gzipPedidos": 185059,
    "bytesTransferidosJs": 185729,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 254,
    "minMs": 241,
    "maxMs": 274,
    "temposMs": "254, 241, 246, 262, 246, 259, 274, 255, 258, 256, 248, 246, 247, 243, 254, 263, 263, 246, 245, 261",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 295,
    "minMs": 262,
    "maxMs": 318,
    "temposMs": "297, 298, 298, 292, 289, 263, 302, 311, 277, 289, 308, 307, 262, 266, 318, 287, 293, 305, 272, 303",
    "requisicoesTotais": 35,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466587,
    "bytesTransferidosJs": 467567,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1429,
    "minMs": 1424,
    "maxMs": 1440,
    "temposMs": "1433, 1427, 1427, 1434, 1432, 1429, 1429, 1429, 1428, 1431, 1440, 1429, 1437, 1425, 1434, 1424, 1426, 1433, 1427, 1424",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1461,
    "minMs": 1449,
    "maxMs": 1480,
    "temposMs": "1460, 1456, 1464, 1461, 1452, 1467, 1465, 1470, 1480, 1463, 1457, 1455, 1468, 1468, 1454, 1460, 1449, 1460, 1467, 1452",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466587,
    "bytesTransferidosJs": 467526,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4152,
    "minMs": 4139,
    "maxMs": 4214,
    "temposMs": "4151, 4214, 4139, 4211, 4151, 4150, 4143, 4153, 4143, 4149, 4158, 4147, 4149, 4143, 4153, 4210, 4152, 4213, 4153, 4156",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4652,
    "minMs": 4639,
    "maxMs": 4663,
    "temposMs": "4656, 4660, 4641, 4643, 4652, 4650, 4648, 4663, 4639, 4657, 4652, 4653, 4652, 4644, 4654, 4646, 4647, 4650, 4659, 4660",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466587,
    "bytesTransferidosJs": 467581,
    "protocolo": "h2"
  }
}
```

## Jornada contatos: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:20.798Z, duração 4 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (286 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (181 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (152 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (460 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (387 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1643 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (138 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000016",
    "status": "in_progress",
    "assignee": "atendente1.020799033@verify.test",
    "sector_id": 14
  },
  {
    "protocol": "2026-000017",
    "status": "in_progress",
    "assignee": "admin.020804129@verify.test",
    "sector_id": 14
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 020799033:*\nBom dia, seu chamado foi aberto na verificação 020800801."
  },
  {
    "body": "*Administrador 020800801:*\nBom dia, falei com a câmara na verificação 020800801."
  }
]
```

## Jornada conversas-menu: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:10.464Z, duração 2 s.

#### Passos

1. ok: Preparar setor e atendente (265 ms)
2. ok: Abrir Chamados pelo menu (137 ms): `01-conversas-vazia.png`
3. ok: Abrir um chamado e conferir os temas (1049 ms): `02-fila-com-chamado.png`, `03-conversa-claro.png`, `04-conversa-escuro.png`, `05-conversa-alto-contraste.png`
4. ok: Estado final do setor (76 ms)

#### Estado final observado

Chamados em atendimento no setor:

```json
{
  "quantidade": 1
}
```

## Jornada final-routes: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:07.337Z, duração 3 s.

#### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (492 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (722 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (252 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (566 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (216 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (76 ms)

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

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:24.786Z, duração 1 s.

#### Passos

1. ok: Preparar um setor com um atendente (253 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (48 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (64 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (50 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (197 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (59 ms)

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

## Jornada qa-auth-form: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:04:20.637Z, duração 70 s.

#### Passos

1. ok: Preparar setor e chamado (309 ms)
2. ok: chromium: formulário e foco durante autenticação e erro (base x head) (14276 ms): `01-chromium-durante-1.png`, `02-chromium-depois-1.png`, `03-chromium-durante-2.png`, `04-chromium-depois-2.png`, `05-chromium-durante-3.png`, `06-chromium-depois-3.png`, `07-chromium-durante-4.png`, `08-chromium-depois-4.png`, `09-chromium-durante-5.png`, `10-chromium-depois-5.png`
3. ok: chromium: erro, nova tentativa certa; carregamento só depois do login aceito (1553 ms): `11-chromium-aceito-carregando.png`
4. ok: firefox: formulário e foco durante autenticação e erro (base x head) (16857 ms): `12-firefox-durante-1.png`, `13-firefox-depois-1.png`, `14-firefox-durante-2.png`, `15-firefox-depois-2.png`, `16-firefox-durante-3.png`, `17-firefox-depois-3.png`, `18-firefox-durante-4.png`, `19-firefox-depois-4.png`, `20-firefox-durante-5.png`, `21-firefox-depois-5.png`
5. ok: firefox: erro, nova tentativa certa; carregamento só depois do login aceito (1812 ms): `22-firefox-aceito-carregando.png`
6. ok: webkit: formulário e foco durante autenticação e erro (base x head) (15333 ms): `23-webkit-durante-1.png`, `24-webkit-depois-1.png`, `25-webkit-durante-2.png`, `26-webkit-depois-2.png`, `27-webkit-durante-3.png`, `28-webkit-depois-3.png`, `29-webkit-durante-4.png`, `30-webkit-depois-4.png`, `31-webkit-durante-5.png`, `32-webkit-depois-5.png`
7. ok: webkit: erro, nova tentativa certa; carregamento só depois do login aceito (1735 ms): `33-webkit-aceito-carregando.png`
8. ok: webkit-iphone13: formulário e foco durante autenticação e erro (base x head) (15655 ms): `34-webkit-iphone13-durante-1.png`, `35-webkit-iphone13-depois-1.png`, `36-webkit-iphone13-durante-2.png`, `37-webkit-iphone13-depois-2.png`, `38-webkit-iphone13-durante-3.png`, `39-webkit-iphone13-depois-3.png`, `40-webkit-iphone13-durante-4.png`, `41-webkit-iphone13-depois-4.png`, `42-webkit-iphone13-durante-5.png`, `43-webkit-iphone13-depois-5.png`
9. ok: webkit-iphone13: erro, nova tentativa certa; carregamento só depois do login aceito (1745 ms): `44-webkit-iphone13-aceito-carregando.png`

#### Estado final observado

chromium autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

chromium sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.660638642@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

firefox autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

firefox sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.660638642@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

webkit autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

webkit sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.660638642@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

webkit-iphone13 autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

webkit-iphone13 sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.660638642@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

Divergências:

```json
[]
```

## E2E local e CI

Commit e957c48e2834b062c8c3e0ebfa997c845b6a3bb6.

- `make test-e2e` (carregamento-sob-demanda, versao-nova, auth, rotas, sidebar, dashboard): 81 passed.
- CI do mesmo SHA: Lint, Código gerado, backend, transcriber, robô e ponta a ponta (1/2 e 2/2) verdes.

## Jornada qa-foco-rascunho: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:08:41.743Z, duração 57 s.

#### Passos

1. ok: Preparar setor e chamado (308 ms)
2. ok: chromium: foco por teclado e anúncio na falha, retry falho e recuperação (1295 ms): `01-chromium-carregando.png`
3. ok: chromium: deploy v1→v2→v3 com rascunho no chamado (2823 ms): `02-chromium-rascunho-apos-deploy.png`
4. ok: chromium: chunk sempre ausente, versão nova x version.json indisponível (8789 ms)
5. ok: firefox: foco por teclado e anúncio na falha, retry falho e recuperação (1923 ms): `03-firefox-carregando.png`
6. ok: firefox: deploy v1→v2→v3 com rascunho no chamado (3446 ms): `04-firefox-rascunho-apos-deploy.png`
7. ok: firefox: chunk sempre ausente, versão nova x version.json indisponível (9190 ms)
8. ok: webkit: foco por teclado e anúncio na falha, retry falho e recuperação (1556 ms): `05-webkit-carregando.png`
9. ok: webkit: deploy v1→v2→v3 com rascunho no chamado (3254 ms): `06-webkit-rascunho-apos-deploy.png`
10. ok: webkit: chunk sempre ausente, versão nova x version.json indisponível (9326 ms)
11. ok: webkit-iphone13: foco por teclado e anúncio na falha, retry falho e recuperação (1556 ms): `07-webkit-iphone13-carregando.png`
12. ok: webkit-iphone13: deploy v1→v2→v3 com rascunho no chamado (3210 ms): `08-webkit-iphone13-rascunho-apos-deploy.png`
13. ok: webkit-iphone13: chunk sempre ausente, versão nova x version.json indisponível (9237 ms)

#### Estado final observado

chromium:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 0,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

firefox:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 1,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

webkit:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 1,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

webkit-iphone13:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Abrir menuGCASPPCentral d\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 1,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

## Jornada qa-inicio: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:49:11.484Z, duração 136 s.

#### Passos

1. ok: Preparar setor e chamado (335 ms)
2. ok: Chunks do build (36 ms)
3. ok: chromium: chunks na entrada sem sessão (/, /login, rota protegida) (7356 ms)
4. ok: chromium: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (18846 ms)
5. ok: chromium: permissão das rotas de administração por link direto (5464 ms)
6. ok: firefox: chunks na entrada sem sessão (/, /login, rota protegida) (9374 ms)
7. ok: firefox: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (19526 ms)
8. ok: firefox: permissão das rotas de administração por link direto (6431 ms)
9. ok: webkit: chunks na entrada sem sessão (/, /login, rota protegida) (8322 ms)
10. ok: webkit: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (19564 ms)
11. ok: webkit: permissão das rotas de administração por link direto (6243 ms)
12. ok: webkit-iphone13: chunks na entrada sem sessão (/, /login, rota protegida) (8370 ms)
13. ok: webkit-iphone13: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (19486 ms)
14. ok: webkit-iphone13: permissão das rotas de administração por link direto (5984 ms)

#### Estado final observado

chunks:

```json
[
  {
    "arquivo": "field-BWBQuGGR.js",
    "gzip": 113701
  },
  {
    "arquivo": "index-CvpY9HQe.js",
    "gzip": 70929
  },
  {
    "arquivo": "lazy-admin-C-MZxBvE.js",
    "gzip": 24039
  },
  {
    "arquivo": "lazy-app-wK_Ayfj_.js",
    "gzip": 281528
  },
  {
    "arquivo": "rolldown-runtime-XKyaHtl9.js",
    "gzip": 429
  }
]
```

chromium entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

chromium prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

chromium permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

firefox entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

firefox prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

firefox permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

webkit entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

webkit prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

webkit permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

webkit-iphone13 entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

webkit-iphone13 prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

webkit-iphone13 permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

Divergências:

```json
[]
```

## Jornada qa-login: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:01:05.020Z, duração 195 s.

#### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: chromium: login pela tela (senha errada, certa; 3 perfis) (3538 ms): `01-chromium-senha-errada.png`
3. ok: chromium: chunk do app lento e com falha durante o login (7734 ms): `02-chromium-login-carregando.png`, `03-chromium-login-falha.png`
4. ok: chromium: três perfis por link direto em todas as rotas; menu, voltar, avançar (30466 ms)
5. ok: chromium: PWA (manifest, service worker, abrir pela start_url) (1975 ms)
6. ok: firefox: login pela tela (senha errada, certa; 3 perfis) (4578 ms): `04-firefox-senha-errada.png`
7. ok: firefox: chunk do app lento e com falha durante o login (8358 ms): `05-firefox-login-carregando.png`, `06-firefox-login-falha.png`
8. ok: firefox: três perfis por link direto em todas as rotas; menu, voltar, avançar (38359 ms)
9. ok: firefox: PWA (manifest, service worker, abrir pela start_url) (2237 ms)
10. ok: webkit: login pela tela (senha errada, certa; 3 perfis) (4071 ms): `07-webkit-senha-errada.png`
11. ok: webkit: chunk do app lento e com falha durante o login (8085 ms): `08-webkit-login-carregando.png`, `09-webkit-login-falha.png`
12. ok: webkit: três perfis por link direto em todas as rotas; menu, voltar, avançar (34731 ms)
13. ok: webkit: PWA (manifest, service worker, abrir pela start_url) (2246 ms)
14. ok: webkit-iphone13: login pela tela (senha errada, certa; 3 perfis) (4080 ms): `10-webkit-iphone13-senha-errada.png`
15. ok: webkit-iphone13: chunk do app lento e com falha durante o login (8099 ms): `11-webkit-iphone13-login-carregando.png`, `12-webkit-iphone13-login-falha.png`
16. ok: webkit-iphone13: três perfis por link direto em todas as rotas; menu, voltar, avançar (33781 ms)
17. ok: webkit-iphone13: PWA (manifest, service worker, abrir pela start_url) (2137 ms)

#### Estado final observado

chromium login:

```json
{
  "jsNoLogin": 3,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

chromium login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

chromium rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

chromium pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": true
}
```

firefox login:

```json
{
  "jsNoLogin": 3,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

firefox login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

firefox rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

firefox pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": false
}
```

webkit login:

```json
{
  "jsNoLogin": 3,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

webkit login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

webkit rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

webkit pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": true
}
```

webkit-iphone13 login:

```json
{
  "jsNoLogin": 3,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

webkit-iphone13 login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

webkit-iphone13 rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

webkit-iphone13 pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": true
}
```

## Jornada qa-midia-preparo: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:09:38.554Z, duração 29 s.

#### Passos

1. ok: Supervisor responsável por um chamado (335 ms)
2. ok: chromium: anexo e texto em preparo com versão nova publicada (6256 ms): `01-chromium-anexo-apos-falha-tardia.png`
3. ok: firefox: anexo e texto em preparo com versão nova publicada (6782 ms): `02-firefox-anexo-apos-falha-tardia.png`
4. ok: webkit: anexo e texto em preparo com versão nova publicada (7292 ms): `03-webkit-anexo-apos-falha-tardia.png`
5. ok: webkit-iphone13: anexo e texto em preparo com versão nova publicada (7217 ms): `04-webkit-iphone13-anexo-apos-falha-tardia.png`

#### Estado final observado

chromium mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto chromium"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

firefox mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto firefox"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

webkit mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto webkit"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

webkit-iphone13 mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto webkit-iphone13"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

Divergências:

```json
[]
```

## Jornada qa-pwa-expirado: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:51:28.065Z, duração 14 s.

#### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: chromium: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (2909 ms): `01-chromium-pwa-expirado.png`
3. ok: firefox: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (3536 ms): `02-firefox-pwa-expirado.png`
4. ok: webkit: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (3117 ms): `03-webkit-pwa-expirado.png`
5. ok: webkit-iphone13: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (3118 ms): `04-webkit-iphone13-pwa-expirado.png`

#### Estado final observado

chromium PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": true,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

firefox PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": false,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

webkit PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": true,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

webkit-iphone13 PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": true,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

Divergências:

```json
[]
```

## Jornada qa-raiz: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:51:41.975Z, duração 230 s.

#### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (230025 ms)

#### Estado final observado

Entrada sem sessão:

```json
{
  "100 ms, 10 Mbit/s /": {
    "base": {
      "medianaMs": 923,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 931,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 920,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 961,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "100 ms, 10 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 920,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 930,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3641,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2130,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3647,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2130,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "300 ms, 1,6 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 3637,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2134,
      "arquivos": 3,
      "gzip": 185059
    }
  }
}
```

## Jornada qa-webkit-retry: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:05:30.811Z, duração 191 s.

#### Passos

1. ok: Preparar setor e chamado (342 ms)
2. ok: chromium: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (20706 ms): `01-chromium-recuperou-lazy-admin-0.png`, `02-chromium-recuperou-lazy-admin-1.png`, `03-chromium-recuperou-lazy-app-2.png`, `04-chromium-recuperou-lazy-app-3.png`, `05-chromium-recuperou-lazy-app-4.png`
3. ok: chromium: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4560 ms)
4. ok: chromium: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (20319 ms)
5. ok: firefox: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (21682 ms): `06-firefox-recuperou-lazy-admin-0.png`, `07-firefox-recuperou-lazy-admin-1.png`, `08-firefox-recuperou-lazy-app-2.png`, `09-firefox-recuperou-lazy-app-3.png`, `10-firefox-recuperou-lazy-app-4.png`
6. ok: firefox: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4779 ms)
7. ok: firefox: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (21533 ms)
8. ok: webkit: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (21793 ms): `11-webkit-recuperou-lazy-admin-0.png`, `12-webkit-recuperou-lazy-admin-1.png`, `13-webkit-recuperou-lazy-app-2.png`, `14-webkit-recuperou-lazy-app-3.png`, `15-webkit-recuperou-lazy-app-4.png`
9. ok: webkit: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4823 ms)
10. ok: webkit: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (21469 ms)
11. ok: webkit-iphone13: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (21838 ms): `16-webkit-iphone13-recuperou-lazy-admin-0.png`, `17-webkit-iphone13-recuperou-lazy-admin-1.png`, `18-webkit-iphone13-recuperou-lazy-app-2.png`, `19-webkit-iphone13-recuperou-lazy-app-3.png`, `20-webkit-iphone13-recuperou-lazy-app-4.png`
12. ok: webkit-iphone13: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4812 ms)
13. ok: webkit-iphone13: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (21432 ms)

#### Estado final observado

chromium 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

chromium sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

chromium abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

firefox 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

firefox sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

firefox abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

webkit 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

webkit-iphone13 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit-iphone13 sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit-iphone13 abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

## Jornada receive-and-assign: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:12.760Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, dois atendentes e um supervisor (383 ms)
2. ok: Atendente entra na tela Chamados e vê a fila vazia (65 ms): `01-fila-vazia.png`
3. ok: Mensagem de número desconhecido entra na fila sem recarregar (78 ms): `02-mensagem-na-fila.png`
4. ok: Reentrega da mesma mensagem não gera efeito (74 ms)
5. ok: Segunda mensagem entra no mesmo chamado, sem abrir outro (171 ms): `03-mesmo-chamado.png`
6. ok: Atendente assume pela fila e cai no chamado (177 ms): `04-conversa-assumida.png`
7. ok: Colega com a tela desatualizada perde a disputa e é avisada (112 ms): `05-disputa-perdida.png`
8. ok: Duas pessoas assumindo ao mesmo tempo: só uma consegue (185 ms)
9. ok: Em Meus chamados o chamado está com o responsável, fora da fila (102 ms): `06-meus-chamados.png`
10. ok: Atendente assume outro chamado pela fila, sem chamado aberto (218 ms): `07-assumido-pela-fila.png`
11. ok: Outro setor não vê a fila nem abre o chamado (758 ms): `08-outro-setor-nao-ve.png`
12. ok: Estado final no banco (354 ms)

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
  "protocol": "2026-000012",
  "status": "in_progress",
  "assignee": "Atendente1 012761598",
  "has_assigned_at": true
}
```

Auditoria do chamado:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 012761598"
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

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:16.753Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (255 ms)
2. ok: Sem assumir, não há como responder (292 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (96 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (224 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (114 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (336 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (77 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (201 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (134 ms)
10. ok: Pela API, quem não é responsável também é recusado (158 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (258 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (416 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (184 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (72 ms)

#### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 18,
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
    "body": "*Atendente1 016754875:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 016754875:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 016754875:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 016754875:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
