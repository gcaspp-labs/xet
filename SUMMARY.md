# Verificação run-20270101-233125

- Commit: `56f30bda8a7076d460516f2b5f31ee007b7d8002` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2027-01-01 23:31:25 -0300
- Resumo gerado em: 2027-01-01 23:37:49 -0300
- WhatsApp: simulado pelo adaptador falso; nada aqui prova o WhatsApp real.

## Fluxos do mapa

| Fluxo | Resultado | Passos | Evidência |
| --- | --- | --- | --- |
| atendimentos-message-revisions | NÃO PROVADO: não percorrido nesta execução | 0 | |
| chave-automatico | NÃO PROVADO: não percorrido nesta execução | 0 | |
| close | NÃO PROVADO: não percorrido nesta execução | 0 | |
| connection | NÃO PROVADO: não percorrido nesta execução | 0 | |
| consult-closed-tickets | PASSOU | 8 | `evidence/consult-closed-tickets/` |
| contact-photo | NÃO PROVADO: não percorrido nesta execução | 0 | |
| contatos | PASSOU | 7 | `evidence/contatos/` |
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
| qa-1003-falha (fora do mapa) | PASSOU | 8 | `evidence/qa-1003-falha/` |
| qa-1003-falha-indice (fora do mapa) | PASSOU | 4 | `evidence/qa-1003-falha-indice/` |
| qa-1003-indice (fora do mapa) | PASSOU | 6 | `evidence/qa-1003-indice/` |
| qa-1003-tamanho (fora do mapa) | PASSOU | 10 | `evidence/qa-1003-tamanho/` |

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

- Linhas de erro no log do backend: 12, sendo 12 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20270101-233125/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 27140 29790 29791 26873 livres.
- Evidências preservadas: 53 arquivo(s) em .verify-app/runs/run-20270101-233125/evidence.

## Detalhe de cada jornada

## Jornada consult-closed-tickets: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:32:24.675Z, duração 10 s.

#### Passos

1. ok: Preparar dois setores, órgãos, contatos e chamados encerrados (1796 ms)
2. ok: Atendente abre Atendimentos: só encerrados, mais recentes primeiro, situação de cada um (259 ms): `01-lista-atendente.png`
3. ok: Busca e filtros no cabeçalho: texto sem acento, responsável, módulo, assunto e período (2799 ms): `02-filtro-modulo-e-etiqueta.png`, `03-assunto-com-sugestao.png`, `04-periodo-sem-resultado.png`
4. ok: Ordem e endereço: escolher Contato crescente ordena e guarda; recarregar mantém (773 ms): `05-ordem-e-busca-no-endereco.png`
5. ok: Clicar na linha abre a ficha só leitura em /atendimentos/:id (211 ms): `06-ficha.png`
6. ok: No celular, o botão Filtros mostra a contagem e filtra pelo painel (452 ms): `07-celular-painel-filtros.png`
7. ok: Administrador: coluna Setor, Responsável e Módulos travados até escolher o setor (1904 ms): `08-admin-travado.png`, `09-admin-filtrado.png`
8. ok: Estado final no banco e na API (221 ms)

#### Estado final observado

Chamados encerrados do setor (banco):

```json
"[{\"closure_type\":\"transferred\",\"has_closed_at\":true},{\"closure_type\":\"cancelled\",\"has_closed_at\":true},{\"closure_type\":\"resolved\",\"has_closed_at\":true},{\"closure_type\":\"resolved\",\"has_closed_at\":true}]"
```

Chamados abertos do setor, fora da lista (banco):

```json
"[{\"n\":1}]"
```

Filtro de situação na API:

```json
"HTTP 200"
```

Filtro desconhecido na API:

```json
"HTTP 400"
```

Setor de outro, para atendente:

```json
"HTTP 403"
```

## Jornada contatos: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:32:19.668Z, duração 5 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (357 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (267 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (180 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (607 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (493 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1878 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (178 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000026",
    "status": "in_progress",
    "assignee": "atendente1.139669297@verify.test",
    "sector_id": 4
  },
  {
    "protocol": "2027-000027",
    "status": "in_progress",
    "assignee": "admin.139674934@verify.test",
    "sector_id": 4
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 139669297:*\nBom dia, seu chamado foi aberto na verificação 139670481."
  },
  {
    "body": "*Administrador 139670481:*\nBom dia, falei com a câmara na verificação 139670481."
  }
]
```

## Jornada qa-1003-falha: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:35:56.102Z, duração 62 s.

#### Passos

1. ok: Preparar dados (2485 ms)
2. ok: computador órgãos: busca retida bloqueia; 500 persistente; recuperação (9961 ms): `01-computador-busca-retida.png`, `02-computador-erro-persistente.png`, `03-computador-recuperado.png`
3. ok: computador órgãos: troca de Por página que falha mantém foco no seletor até o erro (9677 ms): `04-computador-tamanho-erro.png`
4. ok: computador atendimentos: filtro retido e 500 bloqueiam; limpar filtro recupera (10164 ms): `05-computador-filtro-retido.png`, `06-computador-filtro-recuperado.png`
5. ok: celular órgãos: busca retida bloqueia; 500 persistente; recuperação (9692 ms): `07-celular-busca-retida.png`, `08-celular-erro-persistente.png`, `09-celular-recuperado.png`
6. ok: celular órgãos: troca de Por página que falha mantém foco no seletor até o erro (9586 ms): `10-celular-tamanho-erro.png`
7. ok: celular atendimentos: filtro retido e 500 bloqueiam; limpar filtro recupera (9934 ms): `11-celular-filtro-retido.png`, `12-celular-filtro-recuperado.png`
8. ok: Estado final no banco (74 ms)

#### Estado final observado

Bloqueios observados:

```json
[
  {
    "label": "computador busca retida",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador tamanho após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 35:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador tamanho: erro final",
    "focus": "BODY"
  },
  {
    "label": "computador filtro retido",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador filtro após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular busca retida",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular tamanho após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 35:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular tamanho: erro final",
    "focus": "BODY"
  },
  {
    "label": "celular filtro retido",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular filtro após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  }
]
```

Totais:

```json
[
  {
    "orgs": 681,
    "closed": 25
  }
]
```

## Jornada qa-1003-falha-indice: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:37:09.606Z, duração 8 s.

#### Passos

1. ok: Preparar dados (2377 ms)
2. ok: computador: um 500 na troca só de página bloqueia até a nova tentativa responder (2690 ms)
3. ok: celular: um 500 na troca só de página bloqueia até a nova tentativa responder (2579 ms)
4. ok: Estado final no banco (54 ms)

#### Estado final observado

Foco na falha de troca de página:

```json
[
  {
    "mode": "computador",
    "held": "BUTTON Próxima",
    "failed": {
      "focus": "BODY",
      "buttons": [
        "Anterior:off",
        "Página 1:off",
        "Página 2:off",
        "Página 76:off",
        "Próxima:off"
      ]
    },
    "after": "BODY"
  },
  {
    "mode": "celular",
    "held": "BUTTON Próxima",
    "failed": {
      "focus": "BODY",
      "buttons": [
        "Anterior:off",
        "Página 1:off",
        "Página 2:off",
        "Página 76:off",
        "Próxima:off"
      ]
    },
    "after": "BODY"
  }
]
```

Totais:

```json
[
  {
    "closed": 25
  }
]
```

## Jornada qa-1003-indice: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:35:42.048Z, duração 14 s.

#### Passos

1. ok: Preparar dados (2651 ms)
2. ok: computador orgaos: troca só de página com resposta retida continua habilitada (2744 ms): `01-computador-orgaos-indice-retido.png`
3. ok: computador atendimentos: troca só de página com resposta retida continua habilitada (2803 ms): `02-computador-atendimentos-indice-retido.png`
4. ok: celular orgaos: troca só de página com resposta retida continua habilitada (2660 ms): `03-celular-orgaos-indice-retido.png`
5. ok: celular atendimentos: troca só de página com resposta retida continua habilitada (2772 ms): `04-celular-atendimentos-indice-retido.png`
6. ok: Estado final no banco (79 ms)

#### Estado final observado

Troca de página retida:

```json
[
  {
    "mode": "computador",
    "label": "orgaos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 61 durante a retenção",
        "pagina": "61",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Página 61",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "61",
      "1"
    ]
  },
  {
    "mode": "computador",
    "label": "atendimentos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 21 durante a retenção",
        "pagina": "21",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Página 21",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "21",
      "1"
    ]
  },
  {
    "mode": "celular",
    "label": "orgaos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 61 durante a retenção",
        "pagina": "61",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Página 61",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "61",
      "1"
    ]
  },
  {
    "mode": "celular",
    "label": "atendimentos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 21 durante a retenção",
        "pagina": "21",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Página 21",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "21",
      "1"
    ]
  }
]
```

Totais:

```json
[
  {
    "orgs": 606,
    "closed": 25
  }
]
```

## Jornada qa-1003-tamanho: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:32:42.054Z, duração 46 s.

#### Passos

1. ok: Preparar dados (3422 ms)
2. ok: computador orgaos: Por página com resposta retida (5306 ms): `01-computador-orgaos-tamanho-retido.png`
3. ok: computador usuarios: Por página com resposta retida (5204 ms): `02-computador-usuarios-tamanho-retido.png`
4. ok: computador contatos: Por página com resposta retida (5331 ms): `03-computador-contatos-tamanho-retido.png`
5. ok: computador atendimentos: Por página com resposta retida (5563 ms): `04-computador-atendimentos-tamanho-retido.png`
6. ok: celular orgaos: Por página com resposta retida (5168 ms): `05-celular-orgaos-tamanho-retido.png`
7. ok: celular usuarios: Por página com resposta retida (5153 ms): `06-celular-usuarios-tamanho-retido.png`
8. ok: celular contatos: Por página com resposta retida (5283 ms): `07-celular-contatos-tamanho-retido.png`
9. ok: celular atendimentos: Por página com resposta retida (5339 ms): `08-celular-atendimentos-tamanho-retido.png`
10. ok: Estado final no banco (65 ms)

#### Estado final observado

Foco e botões:

```json
[
  {
    "mode": "computador",
    "label": "orgaos",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 8:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "computador",
    "label": "usuarios",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Página 4:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "computador",
    "label": "contatos",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "computador",
    "label": "atendimentos",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "celular",
    "label": "orgaos",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 8:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "celular",
    "label": "usuarios",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 4:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "celular",
    "label": "contatos",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "mode": "celular",
    "label": "atendimentos",
    "during": "BUTTON Por página (desabilitado)",
    "afterPointer": "BUTTON Por página (desabilitado)",
    "after": "BUTTON Por página",
    "tabbed": "BUTTON Página 1",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  }
]
```

Totais:

```json
[
  {
    "orgs": 156,
    "closed": 25,
    "users": 61
  }
]
```
