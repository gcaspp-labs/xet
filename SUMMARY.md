# Verificação run-20261231-191803

- Commit: `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2026-12-31 19:18:03 -0300
- Resumo gerado em: 2026-12-31 19:27:38 -0300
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
| contatos | NÃO PROVADO: não percorrido nesta execução | 0 | |
| conversas-menu | NÃO PROVADO: não percorrido nesta execução | 0 | |
| edit-delete-messages-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| edit-delete-sent-message | NÃO PROVADO: não percorrido nesta execução | 0 | |
| em-atendimento-painel | NÃO PROVADO: não percorrido nesta execução | 0 | |
| filtro-setor-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| final-routes | NÃO PROVADO: não percorrido nesta execução | 0 | |
| foco-por-mouse | NÃO PROVADO: não percorrido nesta execução | 0 | |
| historico-do-contato-na-tela-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| instalar-como-app | NÃO PROVADO: não percorrido nesta execução | 0 | |
| lancamento-em-lote | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclado-no-atendimento | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclar-encerrado-em-pendente | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclar-novo-em-encerrado | NÃO PROVADO: não percorrido nesta execução | 0 | |
| message-revisions | NÃO PROVADO: não percorrido nesta execução | 0 | |
| pendente-retomada | NÃO PROVADO: não percorrido nesta execução | 0 | |
| receive-and-assign | NÃO PROVADO: não percorrido nesta execução | 0 | |
| reply | NÃO PROVADO: não percorrido nesta execução | 0 | |
| status-e-envio-individual-em-atendimentos | NÃO PROVADO: não percorrido nesta execução | 0 | |
| transcricao-de-audio | NÃO PROVADO: não percorrido nesta execução | 0 | |
| transfer | NÃO PROVADO: não percorrido nesta execução | 0 | |
| carregamento-medicao-precisa (fora do mapa) | PASSOU | 5 | `evidence/carregamento-medicao-precisa/` |
| qa-raiz-precisa (fora do mapa) | PASSOU | 1 | `evidence/qa-raiz-precisa/` |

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

- Linhas de erro no log do backend: 0, sendo 0 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20261231-191803/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 26440 29090 29091 26173 livres.
- Evidências preservadas: 2 arquivo(s) em .verify-app/runs/run-20261231-191803/evidence.

## Detalhe de cada jornada

## Jornada carregamento-medicao-precisa: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:18:16.812Z, duração 328 s.

#### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1487 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (35280 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (74388 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (216896 ms)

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
    "gzipHtml": 185058,
    "jsPedidos": 3,
    "gzipPedidos": 185058,
    "bytesTransferidosJs": 185728,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 234,
    "minMs": 215,
    "maxMs": 263,
    "temposMs": "255, 220, 231, 215, 216, 242, 238, 235, 263, 254, 216, 257, 235, 232, 223, 231, 230, 263, 247, 228",
    "requisicoesTotais": 34,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 235,
    "minMs": 211,
    "maxMs": 259,
    "temposMs": "238, 240, 224, 235, 242, 253, 239, 235, 211, 254, 227, 223, 237, 235, 235, 259, 216, 220, 225, 251",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466588,
    "bytesTransferidosJs": 467568,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 981,
    "minMs": 955,
    "maxMs": 997,
    "temposMs": "985, 988, 976, 989, 989, 957, 955, 956, 981, 968, 981, 988, 973, 978, 957, 997, 981, 984, 989, 991",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479165,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1084,
    "minMs": 1055,
    "maxMs": 1101,
    "temposMs": "1055, 1090, 1089, 1101, 1085, 1059, 1066, 1081, 1101, 1065, 1090, 1077, 1086, 1065, 1082, 1098, 1089, 1087, 1079, 1076",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466588,
    "bytesTransferidosJs": 467591,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 3916,
    "minMs": 3896,
    "maxMs": 3947,
    "temposMs": "3920, 3911, 3898, 3920, 3923, 3928, 3906, 3916, 3896, 3908, 3919, 3920, 3916, 3947, 3913, 3918, 3910, 3907, 3909, 3926",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4283,
    "minMs": 4262,
    "maxMs": 4307,
    "temposMs": "4284, 4307, 4265, 4273, 4285, 4287, 4280, 4284, 4279, 4262, 4284, 4273, 4295, 4278, 4278, 4284, 4279, 4281, 4288, 4286",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466588,
    "bytesTransferidosJs": 467591,
    "protocolo": "h2"
  }
}
```

## Jornada qa-raiz-precisa: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:23:45.545Z, duração 230 s.

#### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (229992 ms)

#### Estado final observado

Entrada sem sessão:

```json
{
  "100 ms, 10 Mbit/s /": {
    "base": {
      "medianaMs": 831,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 553,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 715,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 446,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "100 ms, 10 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 828,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 553,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3543,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2043,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3231,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 1732,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "300 ms, 1,6 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 3547,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2042,
      "arquivos": 3,
      "gzip": 185058
    }
  }
}
```
