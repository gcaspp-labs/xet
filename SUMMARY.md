# Verificação run-20261231-162346

- Commit: `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2026-12-31 16:23:46 -0300
- Resumo gerado em: 2026-12-31 16:50:34 -0300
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
| carregamento-falha (fora do mapa) | FALHOU no WebKit (retry não recupera); Chromium e Firefox passaram | 25 | `evidence/carregamento-falha/` |
| carregamento-medicao (fora do mapa) | PASSOU | 6 | `evidence/carregamento-medicao/` |
| carregamento-medicao-http2 (fora do mapa) | PASSOU | 5 | `evidence/carregamento-medicao-http2/` |
| carregamento-rotas (fora do mapa) | PASSOU | 6 | `evidence/carregamento-rotas/` |
| carregamento-webkit-retry (fora do mapa) | FALHOU no WebKit (retry e recarga não recuperam); Chromium e Firefox passaram | 9 | `evidence/carregamento-webkit-retry/` |
| hipotese-semhelper (fora do mapa) | experimento em cópia descartável (não é o código do PR); retry recupera no WebKit | 5 | `evidence/hipotese-semhelper/` |
| hipotese-semnada (fora do mapa) | experimento em cópia descartável (não é o código do PR); retry recupera no WebKit | 5 | `evidence/hipotese-semnada/` |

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
- Log: `.verify-app/runs/run-20261231-162346/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 26240 28890 28891 25973 livres.
- Evidências preservadas: 72 arquivo(s) em .verify-app/runs/run-20261231-162346/evidence.

## Detalhe de cada jornada

## Jornada carregamento-falha: FALHOU no WebKit (retry não recupera); Chromium e Firefox passaram

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:42:12.028Z, duração 159 s.

#### Passos

1. ok: Preparar setor e chamado (329 ms)
2. ok: chromium: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (9070 ms)
3. ok: chromium: foco por teclado, anúncio, falha persistente sem recarga (967 ms): `01-chromium-carregando.png`
4. ok: chromium: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (375 ms)
5. ok: chromium: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (1141 ms)
6. ok: chromium: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (2695 ms): `02-chromium-rascunho-apos-deploy.png`
7. ok: chromium: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (8573 ms)
8. ok: firefox: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (10054 ms)
9. ok: firefox: foco por teclado, anúncio, falha persistente sem recarga (1172 ms): `03-firefox-carregando.png`
10. ok: firefox: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (678 ms)
11. ok: firefox: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (1321 ms)
12. ok: firefox: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (3163 ms): `04-firefox-rascunho-apos-deploy.png`
13. ok: firefox: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (9543 ms)
14. ok: webkit: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (26196 ms)
15. ok: webkit: foco por teclado, anúncio, falha persistente sem recarga (8153 ms)
16. ok: webkit: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (715 ms)
17. ok: webkit: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (7376 ms)
18. ok: webkit: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (3171 ms): `05-webkit-rascunho-apos-deploy.png`
19. ok: webkit: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (9264 ms)
20. ok: webkit-iphone13: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (25672 ms)
21. ok: webkit-iphone13: foco por teclado, anúncio, falha persistente sem recarga (8097 ms)
22. ok: webkit-iphone13: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (624 ms)
23. ok: webkit-iphone13: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (7330 ms)
24. ok: webkit-iphone13: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (3194 ms): `06-webkit-iphone13-rascunho-apos-deploy.png`
25. ok: webkit-iphone13: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (9188 ms)

#### Estado final observado

chromium:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "recuperou": true,
    "depois": "H1 \"Usuários\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": true
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 3
    }
  ]
}
```

firefox:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "recuperou": true,
    "depois": "H1 \"Usuários\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": true
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 3
    }
  ]
}
```

webkit:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "sem estado de carregamento",
    "recuperou": false,
    "depois": "BUTTON \"Tentar novamente\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": false
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 3
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 1
    }
  ]
}
```

webkit-iphone13:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Abrir menuGCASPPCentral d\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "sem estado de carregamento",
    "recuperou": false,
    "depois": "BUTTON \"Tentar novamente\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": false
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 2
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 1
    }
  ]
}
```

## Jornada carregamento-medicao: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:26:49.475Z, duração 178 s.

#### Passos

1. ok: Preparar setor e chamado (307 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1385 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16258 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (38352 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (120035 ms)
6. ok: Comparar com a base: /atendimentos/:id de chamado em andamento (1498 ms)

#### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 479367,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185151,
    "jsPedidos": 3,
    "gzipPedidos": 185151,
    "bytesTransferidosJs": 186565,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 244,
    "minMs": 232,
    "maxMs": 265,
    "temposMs": "246, 243, 250, 245, 249, 234, 232, 265, 243, 243",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479367
  },
  "depois": {
    "medianaMs": 212,
    "minMs": 199,
    "maxMs": 228,
    "temposMs": "216, 212, 213, 217, 208, 208, 212, 199, 202, 228",
    "requisicoesTotais": 36,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 471689
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1427,
    "minMs": 1419,
    "maxMs": 1437,
    "temposMs": "1426, 1437, 1431, 1431, 1428, 1422, 1433, 1425, 1420, 1419",
    "requisicoesTotais": 35,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479284
  },
  "depois": {
    "medianaMs": 957,
    "minMs": 919,
    "maxMs": 979,
    "temposMs": "946, 964, 959, 951, 961, 957, 919, 954, 957, 979",
    "requisicoesTotais": 39,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 471689
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4161,
    "minMs": 4133,
    "maxMs": 4216,
    "temposMs": "4143, 4143, 4209, 4216, 4151, 4143, 4170, 4133, 4215, 4216",
    "requisicoesTotais": 35,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479284
  },
  "depois": {
    "medianaMs": 3665,
    "minMs": 3652,
    "maxMs": 4170,
    "temposMs": "4170, 3654, 4145, 3664, 3665, 3658, 4168, 3652, 3658, 4149",
    "requisicoesTotais": 39,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 471689
  }
}
```

Base e PR:

```json
"ambos mostram Não encontrado (comportamento inalterado)"
```

## Jornada carregamento-medicao-http2: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:24:14.919Z, duração 154 s.

#### Passos

1. ok: Preparar setor e chamado (371 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1433 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16517 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (34019 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (101851 ms)

#### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 479165,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185151,
    "jsPedidos": 3,
    "gzipPedidos": 185151,
    "bytesTransferidosJs": 185746,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 253,
    "minMs": 243,
    "maxMs": 259,
    "temposMs": "251, 247, 246, 243, 259, 258, 256, 248, 254, 254",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 224,
    "minMs": 202,
    "maxMs": 276,
    "temposMs": "218, 263, 225, 276, 269, 212, 202, 206, 222, 264",
    "requisicoesTotais": 36,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 470282,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1428,
    "minMs": 1423,
    "maxMs": 1434,
    "temposMs": "1427, 1429, 1431, 1425, 1428, 1426, 1423, 1432, 1434, 1426",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 951,
    "minMs": 919,
    "maxMs": 958,
    "temposMs": "941, 952, 956, 956, 920, 958, 949, 952, 948, 919",
    "requisicoesTotais": 37,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 470282,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4150,
    "minMs": 4142,
    "maxMs": 4217,
    "temposMs": "4147, 4149, 4216, 4142, 4207, 4150, 4142, 4210, 4143, 4217",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 3663,
    "minMs": 3650,
    "maxMs": 4151,
    "temposMs": "3653, 3653, 3650, 3669, 3665, 4151, 3653, 3661, 3664, 3666",
    "requisicoesTotais": 37,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 470305,
    "protocolo": "h2"
  }
}
```

## Jornada carregamento-rotas: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:31:37.639Z, duração 34 s.

#### Passos

1. ok: Preparar setor e chamado (319 ms)
2. ok: Login: só 3 arquivos JS; senha errada recusada; link protegido sem sessão vai ao login (978 ms): `01-login.png`
3. ok: Administrador: link direto em todas as rotas (10619 ms): `02-rotas-administrador.png`
4. ok: Supervisor: link direto em todas as rotas (10456 ms): `03-rotas-supervisor.png`
5. ok: Atendente: link direto em todas as rotas (10529 ms): `04-rotas-atendente.png`
6. ok: Menu, voltar e avançar sem recarregar (976 ms)

#### Estado final observado

JS pedido em /login:

```json
[
  "/assets/index-CPOatT6X.js",
  "/assets/rolldown-runtime-WkwZ5CU-.js",
  "/assets/field-CbFPrBoj.js"
]
```

Sem sessão em rota protegida: chunks pedidos:

```json
[
  "lazy-app"
]
```

Administrador:

```json
[
  "/ -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/dashboard -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/atendimentos -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos/3 -> /atendimentos/3: Não encontrado [lazy-app]",
  "/chamados -> /chamados: Chamados [lazy-app]",
  "/chamados/3 -> /chamados/3: Carla Carregamento [lazy-app]",
  "/contatos -> /contatos: Contatos [lazy-app]",
  "/orgaos -> /orgaos: Órgãos [lazy-app]",
  "/modulos -> /modulos: Módulos [lazy-admin, lazy-app]",
  "/assuntos -> /assuntos: Assuntos [lazy-admin, lazy-app]",
  "/classificacoes -> /classificacoes: Classificações [lazy-admin, lazy-app]",
  "/conexao -> /conexao: Conexão do WhatsApp [lazy-admin, lazy-app]",
  "/admin/setores -> /admin/setores: Setores [lazy-admin, lazy-app]",
  "/admin/usuarios -> /admin/usuarios: Usuários [lazy-admin, lazy-app]",
  "/admin/legado -> /admin/legado: Sistema legado [lazy-admin, lazy-app]",
  "/nao-existe -> /nao-existe: Não encontrado [lazy-app]"
]
```

Supervisor:

```json
[
  "/ -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/dashboard -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/atendimentos -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos/3 -> /atendimentos/3: Não encontrado [lazy-app]",
  "/chamados -> /chamados: Chamados [lazy-app]",
  "/chamados/3 -> /chamados/3: Carla Carregamento [lazy-app]",
  "/contatos -> /contatos: Contatos [lazy-app]",
  "/orgaos -> /orgaos: Órgãos [lazy-app]",
  "/modulos -> /modulos: Módulos [lazy-admin, lazy-app]",
  "/assuntos -> /assuntos: Assuntos [lazy-admin, lazy-app]",
  "/classificacoes -> /classificacoes: Classificações [lazy-admin, lazy-app]",
  "/conexao -> /conexao: Conexão do WhatsApp [lazy-admin, lazy-app]",
  "/admin/setores -> /admin/setores: Setores [lazy-admin, lazy-app]",
  "/admin/usuarios -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/admin/legado -> /admin/legado: Sistema legado [lazy-admin, lazy-app]",
  "/nao-existe -> /nao-existe: Não encontrado [lazy-app]"
]
```

Atendente:

```json
[
  "/ -> /atendimentos: Atendimentos [lazy-app]",
  "/dashboard -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos/3 -> /atendimentos/3: Não encontrado [lazy-app]",
  "/chamados -> /chamados: Chamados [lazy-app]",
  "/chamados/3 -> /chamados/3: Carla Carregamento [lazy-app]",
  "/contatos -> /contatos: Contatos [lazy-app]",
  "/orgaos -> /orgaos: Órgãos [lazy-app]",
  "/modulos -> /atendimentos: Atendimentos [lazy-app]",
  "/assuntos -> /atendimentos: Atendimentos [lazy-app]",
  "/classificacoes -> /atendimentos: Atendimentos [lazy-app]",
  "/conexao -> /atendimentos: Atendimentos [lazy-app]",
  "/admin/setores -> /atendimentos: Atendimentos [lazy-app]",
  "/admin/usuarios -> /atendimentos: Atendimentos [lazy-app]",
  "/admin/legado -> /admin/legado: Sistema legado [lazy-admin, lazy-app]",
  "/nao-existe -> /nao-existe: Não encontrado [lazy-app]"
]
```

## Jornada carregamento-webkit-retry: FALHOU no WebKit (retry e recarga não recuperam); Chromium e Firefox passaram

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:46:22.631Z, duração 67 s.

#### Passos

1. ok: Preparar setor e chamado (325 ms)
2. ok: webkit: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (14104 ms): `01-webkit-404-preso.png`, `02-webkit-404-apos-recarregar.png`
3. ok: webkit: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (14149 ms): `03-webkit-offline-preso.png`, `04-webkit-offline-apos-recarregar.png`
4. ok: webkit-iphone13: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (14069 ms): `05-webkit-iphone13-404-preso.png`, `06-webkit-iphone13-404-apos-recarregar.png`
5. ok: webkit-iphone13: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (14060 ms): `07-webkit-iphone13-offline-preso.png`, `08-webkit-iphone13-offline-apos-recarregar.png`
6. ok: chromium: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2448 ms)
7. ok: chromium: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2329 ms)
8. ok: firefox: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2767 ms)
9. ok: firefox: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2485 ms)

#### Estado final observado

webkit, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "GCASPP Central de Atendimento Recolher menu Dashboard HELPDESK Atendimentos Chamados Contatos Conexão CADASTRO Órgãos Módulos Assuntos Setores Administrador da verificação Administrador Configurações Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

webkit, sem conexão:

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "GCASPP Central de Atendimento Recolher menu Dashboard HELPDESK Atendimentos Chamados Contatos Conexão CADASTRO Órgãos Módulos Assuntos Setores Administrador da verificação Administrador Configurações Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

webkit-iphone13, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "Abrir menu GCASPP Central de Atendimento Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

webkit-iphone13, sem conexão:

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "Abrir menu GCASPP Central de Atendimento Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

chromium, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

chromium, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

firefox, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

firefox, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

## Jornada contatos: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:49:54.956Z, duração 4 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (326 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (220 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (203 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (551 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (388 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1494 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (154 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000018",
    "status": "in_progress",
    "assignee": "atendente1.594956181@verify.test",
    "sector_id": 17
  },
  {
    "protocol": "2026-000019",
    "status": "in_progress",
    "assignee": "admin.594961083@verify.test",
    "sector_id": 17
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 594956181:*\nBom dia, seu chamado foi aberto na verificação 594957248."
  },
  {
    "body": "*Administrador 594957248:*\nBom dia, falei com a câmara na verificação 594957248."
  }
]
```

## Jornada conversas-menu: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:40.615Z, duração 2 s.

#### Passos

1. ok: Preparar setor e atendente (246 ms)
2. ok: Abrir Chamados pelo menu (128 ms): `01-conversas-vazia.png`
3. ok: Abrir um chamado e conferir os temas (1071 ms): `02-fila-com-chamado.png`, `03-conversa-claro.png`, `04-conversa-escuro.png`, `05-conversa-alto-contraste.png`
4. ok: Estado final do setor (58 ms)

#### Estado final observado

Chamados em atendimento no setor:

```json
{
  "quantidade": 1
}
```

## Jornada final-routes: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:37.689Z, duração 3 s.

#### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (497 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (659 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (245 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (430 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (218 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (71 ms)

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

## Jornada hipotese-semhelper: experimento em cópia descartável (não é o código do PR); retry recupera no WebKit

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:09.282Z, duração 11 s.

#### Passos

1. ok: Preparar setor e chamado (330 ms)
2. ok: webkit: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2604 ms)
3. ok: webkit: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2555 ms)
4. ok: webkit-iphone13: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2509 ms)
5. ok: webkit-iphone13: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2516 ms)

#### Estado final observado

webkit, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit-iphone13, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit-iphone13, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

## Jornada hipotese-semnada: experimento em cópia descartável (não é o código do PR); retry recupera no WebKit

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:20.670Z, duração 11 s.

#### Passos

1. ok: Preparar setor e chamado (367 ms)
2. ok: webkit: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2569 ms)
3. ok: webkit: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2569 ms)
4. ok: webkit-iphone13: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2519 ms)
5. ok: webkit-iphone13: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2522 ms)

#### Estado final observado

webkit, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit-iphone13, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit-iphone13, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

## Jornada instalar-como-app: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:49:16.511Z, duração 1 s.

#### Passos

1. ok: Preparar um setor com um atendente (301 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (35 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (60 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (48 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (172 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (92 ms)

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

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:42.800Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, dois atendentes e um supervisor (373 ms)
2. ok: Atendente entra na tela Chamados e vê a fila vazia (82 ms): `01-fila-vazia.png`
3. ok: Mensagem de número desconhecido entra na fila sem recarregar (162 ms): `02-mensagem-na-fila.png`
4. ok: Reentrega da mesma mensagem não gera efeito (101 ms)
5. ok: Segunda mensagem entra no mesmo chamado, sem abrir outro (174 ms): `03-mesmo-chamado.png`
6. ok: Atendente assume pela fila e cai no chamado (202 ms): `04-conversa-assumida.png`
7. ok: Colega com a tela desatualizada perde a disputa e é avisada (140 ms): `05-disputa-perdida.png`
8. ok: Duas pessoas assumindo ao mesmo tempo: só uma consegue (198 ms)
9. ok: Em Meus chamados o chamado está com o responsável, fora da fila (123 ms): `06-meus-chamados.png`
10. ok: Atendente assume outro chamado pela fila, sem chamado aberto (215 ms): `07-assumido-pela-fila.png`
11. ok: Outro setor não vê a fila nem abre o chamado (936 ms): `08-outro-setor-nao-ve.png`
12. ok: Estado final no banco (409 ms)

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
  "protocol": "2026-000013",
  "status": "in_progress",
  "assignee": "Atendente1 522801417",
  "has_assigned_at": true
}
```

Auditoria do chamado:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 522801417"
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

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:47.330Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (336 ms)
2. ok: Sem assumir, não há como responder (302 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (98 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (210 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (122 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (399 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (64 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (150 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (156 ms)
10. ok: Pela API, quem não é responsável também é recusado (126 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (252 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (435 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (213 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (58 ms)

#### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 19,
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
    "body": "*Atendente1 527331164:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 527331164:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 527331164:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 527331164:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
