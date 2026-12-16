# Verificação run-20261215-223451

- Commit: `ab6c99e4a400a6d4879700164ddff5fab969bf2b` (branch `ticket/896-dashboard-so-no-periodo`)
- Arquivos sem commit na subida: 0
- Início: 2026-12-15 22:34:51 -0300
- Resumo gerado em: 2026-12-15 22:37:08 -0300
- WhatsApp: simulado pelo adaptador falso; nada aqui prova o WhatsApp real.

## Fluxos do mapa

| Fluxo | Resultado | Passos | Evidência |
| --- | --- | --- | --- |
| atendimentos-message-revisions | NÃO PROVADO: não percorrido nesta execução | 0 | |
| chave-automatico | NÃO PROVADO: não percorrido nesta execução | 0 | |
| close | NÃO PROVADO: não percorrido nesta execução | 0 | |
| connection | PASSOU | 10 | `evidence/connection/` |
| consult-closed-tickets | NÃO PROVADO: não percorrido nesta execução | 0 | |
| consult-subjects | NÃO PROVADO: não percorrido nesta execução | 0 | |
| contact-photo | NÃO PROVADO: não percorrido nesta execução | 0 | |
| contatos | NÃO PROVADO: não percorrido nesta execução | 0 | |
| conversas-menu | NÃO PROVADO: não percorrido nesta execução | 0 | |
| edit-delete-messages-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| edit-delete-sent-message | NÃO PROVADO: não percorrido nesta execução | 0 | |
| filtro-setor-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| final-routes | PASSOU | 6 | `evidence/final-routes/` |
| foco-por-mouse | NÃO PROVADO: não percorrido nesta execução | 0 | |
| historico-do-contato-na-tela-chamados | NÃO PROVADO: não percorrido nesta execução | 0 | |
| instalar-como-app | NÃO PROVADO: não percorrido nesta execução | 0 | |
| lancamento-em-lote | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclado-no-atendimento | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclar-encerrado-em-pendente | NÃO PROVADO: não percorrido nesta execução | 0 | |
| mesclar-novo-em-encerrado | NÃO PROVADO: não percorrido nesta execução | 0 | |
| message-revisions | NÃO PROVADO: não percorrido nesta execução | 0 | |
| pendente-retomada | PASSOU | 9 | `evidence/pendente-retomada/` |
| receive-and-assign | NÃO PROVADO: não percorrido nesta execução | 0 | |
| reply | NÃO PROVADO: não percorrido nesta execução | 0 | |
| status-e-envio-individual-em-atendimentos | NÃO PROVADO: não percorrido nesta execução | 0 | |
| transcricao-de-audio | NÃO PROVADO: não percorrido nesta execução | 0 | |
| transfer | PASSOU | 15 | `evidence/transfer/` |
| dashboard-no-periodo (fora do mapa) | PASSOU | 5 | `evidence/dashboard-no-periodo/` |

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
- consult-subjects: [não coberto] Permissão, setor vazio, ausência de resultados e tela estreita (`subjects.spec.ts`).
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
- filtro-setor-chamados: [não coberto] Atendente e supervisor não veem o seletor nem escrevem `?setor` no endereço, e o atendente vê só o próprio setor (`frontend/e2e/conversas-setor.spec.ts`).
- filtro-setor-chamados: [não coberto] O Novo chamado aberto com um setor escolhido mantém o setor no endereço do chamado criado, e a janela não oferece setor inativo (`frontend/e2e/conversas-setor.spec.ts`, `frontend/e2e/conversas-nova.spec.ts`).
- filtro-setor-chamados: [não coberto] As abas no celular mostram as contagens só do setor escolhido (`frontend/e2e/conversas-setor.spec.ts`).
- filtro-setor-chamados: [não coberto] Sair do chamado por encerrar, devolver à fila, transferir ou cancelar volta com `?setor` no mesmo setor (`frontend/e2e/conversas-setor.spec.ts`).
- final-routes: [não coberto] `/atendimentos/<id>` de chamado ativo, sem acesso (403), e o item do menu ativo em cada caso (`rotas.spec.ts`).
- final-routes: [não coberto] Endereços desconhecidos sem sessão, que vão para o login (`rotas.spec.ts`).
- historico-do-contato-na-tela-chamados: [não coberto] A paginação de 20 com "Carregar mais" num contato com mais de 20 chamados (`historico-contato.spec.ts` usa 5).
- historico-do-contato-na-tela-chamados: [não coberto] O contato só com o chamado aberto e a lista vazia devolvida pelo backend, o filtro de setores do usuário e o administrador vendo todos (`historico-contato.spec.ts` cobre o primeiro chamado).
- historico-do-contato-na-tela-chamados: [não coberto] Áudio sem transcrição concluída não casa pela transcrição (`TestContactHistorySearchSkipsUnfinishedTranscriptions` e `TestContactHistorySearchSkipsTranscriptionOfDeletedAudio`, só integração).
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

- Linhas de erro no log do backend: 6, sendo 6 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20261215-223451/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 25540 28190 28191 25273 livres.
- Evidências preservadas: 45 arquivo(s) em .verify-app/runs/run-20261215-223451/evidence.

## Detalhe de cada jornada

## Jornada connection: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:11.831Z, duração 8 s.

#### Passos

1. ok: Preparar setor nunca conectado, com supervisor e atendente (806 ms)
2. ok: Número nunca conectado: o sino avisa e leva à tela de conexão (648 ms): `01-aviso-no-sino.png`, `02-nunca-conectado.png`
3. ok: Conectar mostra o QR code, que troca sozinho (330 ms): `03-qr-code.png`
4. ok: Celular lê o QR code: a tela mostra o número conectado, sem recarregar (474 ms): `04-conectado.png`
5. ok: Queda da conexão: o item aparece no sino, sem recarregar (465 ms): `05-queda-no-sino.png`
6. ok: Desvinculado pelo celular: a tela pede um novo QR code (406 ms): `06-requer-qr-code.png`
7. ok: Reconecta e desvincula pela tela, com confirmação (1101 ms): `07-confirmar-desvinculo.png`, `08-desvinculado.png`
8. ok: Número já ligado a outro setor é recusado, com o motivo na tela (1097 ms): `09-numero-de-outro-setor.png`
9. ok: Atendente não vê a conexão nem o aviso no sino, e a rota o devolve a Atendimentos (1585 ms): `10-atendente-sem-conexao.png`
10. ok: Estado final no banco, com a auditoria da conexão (340 ms)

#### Estado final observado

Atendente tentando conectar pela API:

```json
{
  "http": 403
}
```

Setor:

```json
{
  "connection_status": "logged_out",
  "phone": null,
  "external_account_id": null
}
```

Auditoria da conexão:

```json
[
  {
    "action": "sector_connected",
    "actor": null
  },
  {
    "action": "sector_disconnected",
    "actor": null
  },
  {
    "action": "sector_connected",
    "actor": null
  },
  {
    "action": "sector_disconnected",
    "actor": "Supervisor 911831573"
  }
]
```

## Jornada dashboard-no-periodo: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:52.438Z, duração 8 s.

#### Passos

1. ok: Preparar setor com um chamado encerrado e outro na fila (1278 ms)
2. ok: Atendente entra em Atendimentos, sem Dashboard no menu, e / e /dashboard o levam a Atendimentos (1178 ms): `01-atendente-atendimentos.png`, `02-atendente-rota-dashboard.png`
3. ok: Supervisor abre no Dashboard, com o item no menu, e vê só "No período" (1738 ms): `03-dashboard-no-periodo.png`, `04-dashboard-filtro-datas.png`
4. ok: Administrador abre no Dashboard, com o item no menu, e vê só "No período" (780 ms): `05-admin-dashboard.png`
5. ok: Estado final no banco (176 ms)

#### Estado final observado

API do Dashboard para o atendente:

```json
{
  "dashboard": 403,
  "graphs": 403
}
```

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

## Jornada final-routes: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:20.953Z, duração 7 s.

#### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (1274 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (1675 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (629 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (1123 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (511 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (153 ms)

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

## Jornada pendente-retomada: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:36:27.803Z, duração 7 s.

#### Passos

1. ok: Preparar setor com atendente e supervisor, e a primeira mensagem do cliente (618 ms)
2. ok: Atendente assume o chamado A e o coloca como pendente, com motivo (847 ms)
3. ok: A aparece na aba Pendentes com protocolo, motivo, quem marcou e o Retomar (221 ms): `01-aba-pendentes.png`
4. ok: Supervisor vê o chamado na aba Pendentes do bloco ao vivo de Atendimentos (836 ms): `02-atendimentos-pendentes.png`
5. ok: Cliente volta a escrever e o chamado B entra na Fila (385 ms): `03-b-na-fila.png`
6. ok: Atendente assume B, vê o aviso de pendente e retoma A pela janela (737 ms): `04-aviso-do-pendente.png`, `05-janela-retomar.png`
7. ok: A abre com as mensagens dos dois na ordem do tempo e os avisos (374 ms): `06-a-com-as-mensagens-dos-dois.png`
8. ok: B aparece em Atendimentos como Mesclado, com o link para A (687 ms): `07-b-mesclado-na-lista.png`, `08-link-para-o-original.png`
9. ok: Estado final no banco: A em atendimento com as mensagens dos dois, B mesclado nele (503 ms)

#### Estado final observado

Chamado A retomado:

```json
{
  "status": "in_progress",
  "closure_type": null,
  "assignee": "Atendente1 987804362",
  "messages": 2
}
```

Chamado B mesclado:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 9,
  "messages": 0
}
```

Auditoria do pendente e da mesclagem:

```json
[
  {
    "ticket_id": 9,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 18,
        "from": null
      }
    }
  },
  {
    "ticket_id": 9,
    "action": "ticket_pending",
    "changes": {
      "status": {
        "to": "pending",
        "from": "in_progress"
      },
      "assignee_id": {
        "to": null,
        "from": 18
      }
    }
  },
  {
    "ticket_id": 10,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 18,
        "from": null
      }
    }
  },
  {
    "ticket_id": 10,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-16T01:36:33.477654Z",
        "from": null
      },
      "message_ids": {
        "to": [
          11
        ],
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 9,
        "from": null
      }
    }
  },
  {
    "ticket_id": 9,
    "action": "ticket_resumed_by_merge",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "pending"
      },
      "assignee_id": {
        "to": 18,
        "from": null
      },
      "merged_protocol": {
        "to": "2026-000010",
        "from": null
      },
      "merged_ticket_id": {
        "to": 10,
        "from": null
      }
    }
  }
]
```

## Jornada transfer: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:35.924Z, duração 16 s.

#### Passos

1. ok: Preparar dois setores conectados, pessoas e dois chamados na fila (1611 ms)
2. ok: Atendente assume o chamado (262 ms)
3. ok: Colega acompanha, sem poder responder nem transferir (643 ms): `01-colega-antes.png`
4. ok: Responsável transfere para o colega e perde a resposta (1529 ms): `02-escolher-destino.png`, `03-depois-de-transferir.png`
5. ok: Novo responsável passa a responder, sem recarregar (327 ms): `04-novo-responsavel-responde.png`
6. ok: Pela API, o responsável anterior é recusado (27 ms)
7. ok: Supervisor transfere o chamado de outra pessoa (1342 ms): `05-supervisor-transferiu.png`
8. ok: Estado final da transferência no banco, com o histórico preservado (318 ms)
9. ok: Responsável assume um segundo chamado para mandar a outro setor (759 ms)
10. ok: Transferência para outro setor é sem formulário e encerra a origem (1312 ms): `06-janela-outro-setor.png`, `07-origem-no-historico.png`
11. ok: Destino recebe na fila, assume e responde (1152 ms): `08-destino-na-fila.png`, `09-destino-responde.png`
12. ok: Estado final da transferência entre setores no banco (350 ms)
13. ok: Chamado de origem abre a ficha só leitura, com o destino na cadeia (524 ms): `10-ficha-origem.png`
14. ok: Destino cancela o chamado novo e a ficha dele traz a origem (1522 ms): `11-ficha-destino-com-origem.png`, `12-ficha-origem-pelo-destino.png`
15. ok: Estado final do destino cancelado no banco (181 ms)

#### Estado final observado

Resposta do responsável anterior pela API:

```json
{
  "http": 403
}
```

Chamado transferido:

```json
{
  "status": "in_progress",
  "assignee": "Atendente1 935925309",
  "messages": 2
}
```

Auditoria da transferência:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 935925309",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 11,
        "from": null
      }
    }
  },
  {
    "action": "ticket_transferred_user",
    "actor": "Atendente1 935925309",
    "changes": {
      "assignee_id": {
        "to": 12,
        "from": 11
      }
    }
  },
  {
    "action": "ticket_transferred_user",
    "actor": "Supervisor 935925309",
    "changes": {
      "assignee_id": {
        "to": 11,
        "from": 12
      }
    }
  }
]
```

Origem e destino:

```json
[
  {
    "sector": "Setor 935925309",
    "status": "closed",
    "closure_type": "transferred",
    "previous_ticket_id": null,
    "subject": null,
    "transfer_reason": "Folha de março é com o outro setor.",
    "organization_id": null
  },
  {
    "sector": "Setor 935926621",
    "status": "in_progress",
    "closure_type": null,
    "previous_ticket_id": 5,
    "subject": null,
    "transfer_reason": null,
    "organization_id": null
  }
]
```

Auditoria da origem:

```json
[
  {
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 11,
        "from": null
      }
    }
  },
  {
    "action": "ticket_transferred_sector",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-16T01:35:46.778308Z",
        "from": null
      },
      "sector_id": {
        "to": 6,
        "from": 5
      },
      "closure_type": {
        "to": "transferred",
        "from": null
      },
      "next_ticket_id": {
        "to": 6,
        "from": null
      },
      "transfer_reason": {
        "to": "Folha de março é com o outro setor.",
        "from": null
      }
    }
  }
]
```

Destino depois do cancelamento:

```json
{
  "status": "closed",
  "closure_type": "cancelled",
  "previous_ticket_id": 5
}
```
