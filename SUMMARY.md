# Verificação run-20261210-122545

Commit: e553a4a53e3fcf72d8b393beeb35ce132e7a3295 (branch `ticket/793-dashboard-atendente`). Worktree: os ajustes de `scripts/verify/` feitos durante a execução ficaram sem commit até o fim; o app rodou no commit acima. Level: journeys.

- Início: 2026-12-10 12:25:45 -0300
- Resumo gerado em: 2026-12-10 12:34:37 -0300
- WhatsApp: simulado pelo adaptador falso; nada aqui prova o WhatsApp real.

## Flows

| Flow | Result | Screenshots |
| --- | --- | --- |
| dashboard-atendente (jornada provisória da #793, fora do mapa) | proved | `dashboard-atendente/` |
| as 25 jornadas do mapa (menu, receber e assumir, responder, assuntos, transferir, encerrar, conexão, Atendimentos, mesclagens, pendentes, editar e excluir, versões, app instalado, foto, histórico, transcrição, lote, chave, status no legado, contatos) | proved | `evidence/<jornada>/` |

## Comparison with the design

Protótipo aprovado da #793, versão C (`prototype/793`, commit `456d215c`), capturas `prototype-captures/793-*`:

- **Abas com a contagem:** igual. Fila (1), Em atendimento (2), Pendentes (1); no celular a aba do meio vira "Atendimento" e as três cabem na largura com o texto Maior.
- **Fila:** igual. Contato, protocolo e órgão à esquerda; tempo e "na fila" à direita; Assumir e o × de cancelar; cabeçalho de colunas; paginação de 5 em 5; altura fixa entre as páginas.
- **Em atendimento:** igual. O setor inteiro, com o responsável ou a pílula "Você" e "há quanto tempo".
- **Pendentes:** igual. Contato, protocolo e órgão; motivo; parado há; "Ver todos os pendentes em Chamados" logo abaixo.
- **Topbar e rodapé:** iguais. "Dashboard" com o setor no breadcrumb, sem filtros nem "No período"; rodapé de uma linha, "Ao vivo. As listas se atualizam sozinhas quando um chamado muda."
- **Diferença de dados, não de desenho:** as capturas da jornada usam contatos e protocolos fictícios da execução (2026-000001, "Prefeitura …"), e o tempo aparece como "agora" porque os chamados acabaram de chegar.

## Not proved

- O WhatsApp real e o que depende dele (QR code, entrega, leitura, áudio) continuam como verificação manual, como nas demais jornadas.
- O celular foi conferido em 390 px com o texto "Maior"; iPhone e Android reais não foram testados.

## Errors in the log

Nenhum erro de aplicação. As 11 linhas de erro do log do backend são requisições canceladas pelo próprio cliente (a jornada troca de tela ou fecha a sessão no meio de uma resposta) — nenhuma 5xx chegou à tela.

## Fluxos do mapa

## Fluxos do mapa

| Fluxo | Resultado | Passos | Evidência |
| --- | --- | --- | --- |
| atendimentos-message-revisions | PASSOU | 7 | `evidence/atendimentos-message-revisions/` |
| chave-automatico | PASSOU | 5 | `evidence/chave-automatico/` |
| close | PASSOU | 13 | `evidence/close/` |
| connection | PASSOU | 10 | `evidence/connection/` |
| consult-closed-tickets | PASSOU | 7 | `evidence/consult-closed-tickets/` |
| consult-subjects | PASSOU | 6 | `evidence/consult-subjects/` |
| contact-photo | PASSOU | 8 | `evidence/contact-photo/` |
| contatos | PASSOU | 7 | `evidence/contatos/` |
| conversas-menu | PASSOU | 4 | `evidence/conversas-menu/` |
| edit-delete-messages-chamados | PASSOU | 11 | `evidence/edit-delete-messages-chamados/` |
| edit-delete-sent-message | PASSOU | 9 | `evidence/edit-delete-sent-message/` |
| final-routes | PASSOU | 6 | `evidence/final-routes/` |
| historico-do-contato-na-tela-chamados | PASSOU | 9 | `evidence/historico-do-contato-na-tela-chamados/` |
| instalar-como-app | PASSOU | 6 | `evidence/instalar-como-app/` |
| lancamento-em-lote | PASSOU | 7 | `evidence/lancamento-em-lote/` |
| mesclado-no-atendimento | PASSOU | 6 | `evidence/mesclado-no-atendimento/` |
| mesclar-encerrado-em-pendente | PASSOU | 9 | `evidence/mesclar-encerrado-em-pendente/` |
| mesclar-novo-em-encerrado | PASSOU | 12 | `evidence/mesclar-novo-em-encerrado/` |
| message-revisions | PASSOU | 7 | `evidence/message-revisions/` |
| pendente-retomada | PASSOU | 9 | `evidence/pendente-retomada/` |
| receive-and-assign | PASSOU | 12 | `evidence/receive-and-assign/` |
| reply | PASSOU | 14 | `evidence/reply/` |
| status-e-envio-individual-em-atendimentos | PASSOU | 11 | `evidence/status-e-envio-individual-em-atendimentos/` |
| transcricao-de-audio | PASSOU | 8 | `evidence/transcricao-de-audio/` |
| transfer | PASSOU | 15 | `evidence/transfer/` |
| dashboard-atendente (fora do mapa) | PASSOU | 9 | `evidence/dashboard-atendente/` |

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
- edit-delete-messages-chamados: [não coberto] Resultado incerto do WhatsApp na tela, prazo de 15 minutos e de exclusão para todos, mensagem enviando ou com falha, áudio, temas, teclado e foco, confirmação duplicada, prévia na lista (inclusive excluir para todos), citação em preparo que some quando a mensagem citada é excluída, supervisor já conectado, mensagem do celular sem menu e perda de responsável durante a edição (testes ponta a ponta em `frontend/e2e/message-edit-delete.spec.ts`).
- edit-delete-messages-chamados: [manual] Edição de texto e legenda e exclusão para todos chegando num celular real pelo Whatsmeow.
- edit-delete-sent-message: [não coberto] Prazo de 15 minutos, prazo da exclusão para todos, mensagem enviando ou com falha, áudio, eco, reinício, resultado incerto, concorrência com encerramento e transferência, prévia da lista escondida (testes de integração em `backend/internal/features/helpdesk/message_actions_test.go`).
- edit-delete-sent-message: [manual] Edição de texto e legenda e exclusão para todos chegando num celular real pelo Whatsmeow.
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

- Linhas de erro no log do backend: 11, sendo 11 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20261210-122545/logs/backend.log`

## Detalhe de cada jornada

## Jornada atendimentos-message-revisions: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:32:32.551Z, duração 6 s.

#### Passos

1. ok: Preparar um atendimento encerrado com mensagens editadas e excluídas (1378 ms)
2. ok: O atendimento encerrado abre em Atendimentos e mostra o conteúdo preservado (478 ms): `01-atendimento-com-conteudo-preservado.png`
3. ok: Somente leitura: nenhuma ação de alterar, restaurar ou reenviar (45 ms)
4. ok: As versões da mensagem do XET por teclado, com a exclusão só no XET (337 ms): `02-versoes-da-mensagem-do-xet.png`
5. ok: Duas sessões: a edição e a exclusão externas atualizam a ficha e as versões abertas, sem recarregar (1801 ms): `03-edicao-externa-em-duas-sessoes.png`, `04-segunda-sessao-edicao-externa.png`, `05-exclusao-externa-em-duas-sessoes.png`, `06-segunda-sessao-exclusao-externa.png`
6. ok: Recarregar mantém o conteúdo, as etiquetas e as versões (269 ms)
7. ok: Estado final no banco (929 ms)

#### Estado final observado

Mensagens do atendimento:

```json
"[{\"id\":63,\"external_message_id\":\"VERIFY-752555899\",\"body\":\"Preciso do boleto de novembro\",\"edited\":true,\"deletion_scope\":\"everyone\",\"deletion_origin\":\"customer\"},{\"id\":64,\"external_message_id\":\"fake-msg-84fe77da-d30c-418a-9c36-ac50af2191a7\",\"body\":\"*Atendente1 752552808:*\\nSegue o boleto de outubro\",\"edited\":true,\"deletion_scope\":\"local\",\"deletion_origin\":\"agent\"}]"
```

Versões da mensagem 63:

```json
"[{\"kind\":\"original\",\"origin\":\"customer\",\"body\":\"Preciso do boleto de setembro\"},{\"kind\":\"edit\",\"origin\":\"customer\",\"body\":\"Preciso do boleto de outubro\"},{\"kind\":\"edit\",\"origin\":\"customer\",\"body\":\"Preciso do boleto de novembro\"},{\"kind\":\"deletion\",\"origin\":\"customer\",\"body\":null}]"
```

Versões da mensagem 64:

```json
"[{\"kind\":\"original\",\"origin\":\"agent\",\"body\":\"*Atendente1 752552808:*\\nSegue o boleto de setembro\"},{\"kind\":\"edit\",\"origin\":\"agent\",\"body\":\"*Atendente1 752552808:*\\nSegue o boleto de outubro\"},{\"kind\":\"deletion\",\"origin\":\"agent\",\"body\":null}]"
```

Chamado:

```json
"{\"status\":\"closed\",\"closure_type\":\"resolved\"}"
```

## Jornada chave-automatico: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:32:39.041Z, duração 3 s.

#### Passos

1. ok: Administrador abre a chave em Configurações › Sistema legado (463 ms): `01-chave-desligada.png`
2. ok: Na pausa, a chave mostra o estado real e continua funcionando (631 ms): `02-chave-desligada-na-pausa.png`
3. ok: Ligar salva na hora e não mexe na pausa (406 ms): `03-chave-ligada.png`
4. ok: Recarregar mantém a chave ligada, sem deploy (342 ms): `04-chave-ligada-apos-recarga.png`
5. ok: Desligar de novo mantém a pausa (386 ms): `05-chave-desligada-de-novo.png`

## Jornada close: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:28:19.517Z, duração 10 s.

#### Passos

1. ok: Preparar setor conectado com módulos, um órgão e um chamado de número desconhecido (741 ms)
2. ok: Atendente assume o chamado (265 ms)
3. ok: Formulário vazio não encerra e diz o que falta (381 ms): `01-formulario-incompleto.png`
4. ok: Com o contato sem cadastro, o backend recusa o encerramento (947 ms): `02-contato-sem-cadastro.png`
5. ok: Atendente cadastra o contato pelo próprio formulário (486 ms)
6. ok: Fim antes do início é recusado (106 ms)
7. ok: Com tudo certo, encerra e volta a Chamados, com o atendimento no histórico (697 ms): `03-formulario-completo.png`, `04-historico-encerrados.png`
8. ok: Supervisor vê o atendimento no histórico, sem recarregar (139 ms): `05-supervisor-historico.png`
9. ok: Chamado encerrado abre a ficha só leitura e não aceita resposta (543 ms): `06-chamado-encerrado.png`
10. ok: Nova mensagem do cliente abre outro chamado, sem reabrir (431 ms): `07-novo-chamado-na-fila.png`
11. ok: Cancelar pelo X da fila, pela janela de mesclar e sem motivo, dispensa o cadastro (1261 ms): `08-cancelamento-pela-janela.png`, `09-cancelamento-confirmar.png`, `10-cancelado-no-historico.png`, `11-cancelado-sem-motivo.png`
12. ok: A janela de cancelamento salva com o motivo opcional (1356 ms): `12-cancelamento-motivo-opcional.png`
13. ok: Estado final do encerramento no banco (483 ms)

#### Estado final observado

Chamado cancelado pelo X, sem motivo:

```json
{
  "status": "closed",
  "closure_type": "cancelled",
  "action": "ticket_cancelled",
  "reason": null,
  "contact_registered": false
}
```

Chamado cancelado pela janela, sem motivo:

```json
{
  "status": "closed",
  "closure_type": "cancelled",
  "action": "ticket_cancelled",
  "reason": null
}
```

Chamado encerrado:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Contracheque",
  "resolution": "Enviada a segunda via.",
  "organization": "Prefeitura 499518041",
  "closed_by": "Atendente1 499517376",
  "has_closed_at": true,
  "end_after_start": true,
  "modules": "Folha, Patrimônio"
}
```

Auditoria do encerramento:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 499517376"
  },
  {
    "action": "ticket_organization_linked",
    "actor": "Atendente1 499517376"
  },
  {
    "action": "ticket_closed",
    "actor": "Atendente1 499517376"
  }
]
```

Chamado novo depois do encerramento:

```json
{
  "id": 15,
  "status": "queued"
}
```

## Jornada connection: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:07.487Z, duração 7 s.

#### Passos

1. ok: Preparar setor nunca conectado, com supervisor e atendente (617 ms)
2. ok: Número nunca conectado: o sino avisa e leva à tela de conexão (507 ms): `01-aviso-no-sino.png`, `02-nunca-conectado.png`
3. ok: Conectar mostra o QR code, que troca sozinho (280 ms): `03-qr-code.png`
4. ok: Celular lê o QR code: a tela mostra o número conectado, sem recarregar (359 ms): `04-conectado.png`
5. ok: Queda da conexão: o item aparece no sino, sem recarregar (329 ms): `05-queda-no-sino.png`
6. ok: Desvinculado pelo celular: a tela pede um novo QR code (365 ms): `06-requer-qr-code.png`
7. ok: Reconecta e desvincula pela tela, com confirmação (1145 ms): `07-confirmar-desvinculo.png`, `08-desvinculado.png`
8. ok: Número já ligado a outro setor é recusado, com o motivo na tela (917 ms): `09-numero-de-outro-setor.png`
9. ok: Atendente não vê a conexão nem o aviso no sino, e a rota o devolve ao Dashboard (1073 ms): `10-atendente-sem-conexao.png`
10. ok: Estado final no banco, com a auditoria da conexão (468 ms)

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
    "actor": "Supervisor 547488687"
  }
]
```

## Jornada consult-closed-tickets: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:32:42.737Z, duração 11 s.

#### Passos

1. ok: Preparar dois setores, órgãos, contatos e chamados encerrados (4191 ms)
2. ok: Atendente abre Atendimentos: só encerrados, mais recentes primeiro, situação de cada um (403 ms): `01-lista-atendente.png`
3. ok: Busca e filtros: texto sem acento, responsável, módulo, assunto e período (2048 ms): `02-assunto-com-sugestao.png`, `03-periodo-sem-resultado.png`
4. ok: Ordem e endereço: clicar em Contato ordena e guarda; recarregar mantém (591 ms): `04-ordem-e-busca-no-endereco.png`
5. ok: Clicar na linha abre a ficha só leitura em /atendimentos/:id (251 ms): `05-ficha.png`
6. ok: Administrador: coluna Setor, Responsável e Módulo travados até escolher o setor (1567 ms): `06-admin-travado.png`, `07-admin-filtrado.png`
7. ok: Estado final no banco e na API (467 ms)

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
"HTTP 400"
```

Setor de outro, para atendente:

```json
"HTTP 403"
```

## Jornada consult-subjects: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:27:52.744Z, duração 4 s.

#### Passos

1. ok: Preparar setor, assuntos e dois chamados (734 ms)
2. ok: Assumir chamado e consultar soluções ao lado do chat (412 ms): `01-assuntos-e-chat.png`
3. ok: Enviar mensagem e buscar sem acentos ou maiúsculas (293 ms): `02-busca-por-solucao.png`
4. ok: Copiar a solução e manter o texto fora do chat (187 ms): `03-solucao-copiada.png`
5. ok: Outro chamado volta à Fila e o anterior lembra a busca (664 ms): `04-busca-restaurada.png`
6. ok: Estado final da conversa e da lista (451 ms)

#### Estado final observado

Mensagem enviada e assunto preservado:

```json
{
  "messages": [
    {
      "body": "*Atendente1 472745848:*\nVou conferir as orientações."
    }
  ],
  "assuntos": 1
}
```

## Jornada contact-photo: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:32:53.989Z, duração 6 s.

#### Passos

1. ok: Preparar setor, contatos e chamados com e sem foto (669 ms)
2. ok: A foto do contato chega aos dados do chamado, e os outros ficam sem foto (24 ms)
3. ok: Conversas: a miniatura, as iniciais e o ícone genérico convivem na Fila (283 ms): `01-conversas-foto-iniciais-icone.png`
4. ok: Cabeçalho do chamado: a foto ao lado do nome e a foto grande com Esc (600 ms): `02-cabecalho-com-foto.png`, `03-foto-grande-pelo-cabecalho.png`
5. ok: Cabeçalho dos outros chamados: iniciais e ícone, sem nada para ampliar (672 ms): `04-cabecalho-com-iniciais.png`, `05-cabecalho-com-icone.png`
6. ok: Contatos: a miniatura, as iniciais e o ícone em cada linha (608 ms): `06-contatos-com-foto.png`, `07-contatos-com-iniciais.png`, `08-contatos-com-icone.png`
7. ok: Ficha do contato: a foto no topo e a foto grande, sem fechar a ficha (1776 ms): `09-ficha-com-foto.png`, `10-foto-grande-pela-ficha.png`
8. ok: Estado final no banco (717 ms)

#### Estado final observado

Versões de foto nos chamados:

```json
{
  "comFoto": "fake-photo-1",
  "semFoto": null,
  "soTelefone": null
}
```

Contatos preparados (banco):

```json
[
  {
    "name": "5511773996360",
    "has_photo": false,
    "checked": true,
    "checked_recently": true
  },
  {
    "name": "Com Foto 773991788",
    "has_photo": true,
    "checked": true,
    "checked_recently": true
  },
  {
    "name": "Sem Foto 773993662",
    "has_photo": false,
    "checked": true,
    "checked_recently": true
  }
]
```

Chamados do setor (banco):

```json
[
  {
    "status": "in_progress",
    "n": 3
  }
]
```

## Jornada contatos: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:00.556Z, duração 6 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (703 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (372 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (337 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (530 ms): `04-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (684 ms): `05-novo-chamado-atendente.png`, `06-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2133 ms): `07-novo-chamado-administrador.png`, `08-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (477 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000058",
    "status": "in_progress",
    "assignee": "atendente1.780557282@verify.test",
    "sector_id": 33
  },
  {
    "protocol": "2026-000059",
    "status": "in_progress",
    "assignee": "admin.780562791@verify.test",
    "sector_id": 33
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 780557282:*\nBom dia, seu chamado foi aberto na verificação 780558281."
  },
  {
    "body": "*Administrador 780558281:*\nBom dia, falei com a câmara na verificação 780558281."
  }
]
```

## Jornada conversas-menu: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:06.996Z, duração 4 s.

#### Passos

1. ok: Preparar setor e atendente (651 ms)
2. ok: Abrir Chamados pelo menu (207 ms): `01-conversas-vazia.png`
3. ok: Abrir um chamado e conferir os temas (1656 ms): `02-fila-com-chamado.png`, `03-conversa-claro.png`, `04-conversa-escuro.png`, `05-conversa-alto-contraste.png`
4. ok: Estado final do setor (216 ms)

#### Estado final observado

Chamados em atendimento no setor:

```json
{
  "quantidade": 1
}
```

## Jornada dashboard-atendente: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:26:36.762Z, duração 6 s.

#### Passos

1. ok: Preparar setor, órgão, contatos e chamados (2098 ms)
2. ok: Ao entrar, o atendente cai no Dashboard, com o item no menu (218 ms): `01-01-inicio-dashboard.png`
3. ok: A aba Fila mostra o chamado do setor e o Assumir (110 ms): `02-02-aba-fila.png`
4. ok: Assumir pela lista abre o chamado em Chamados (295 ms): `03-03-assumido-em-chamados.png`
5. ok: De volta ao Dashboard, Em atendimento mostra o setor inteiro (293 ms): `04-04-aba-em-atendimento.png`
6. ok: O chamado do colega abre só para leitura (267 ms): `05-05-colega-so-leitura.png`
7. ok: Pendentes mostra motivo e tempo, e Ver todos abre Chamados na aba (414 ms): `06-06-aba-pendentes.png`, `07-07-ver-todos-em-chamados.png`
8. ok: No celular, com o texto Maior, a tela não rola para o lado (1283 ms): `08-08-celular-maior.png`
9. ok: Estado final no banco (237 ms)

#### Estado final observado

Chamados do setor:

```json
[
  {
    "id": 1,
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "Atendente1 396762833"
  },
  {
    "id": 2,
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "Atendente2 396762833"
  },
  {
    "id": 3,
    "protocol": "2026-000003",
    "status": "pending",
    "assignee": null
  }
]
```

## Jornada edit-delete-messages-chamados: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:27:56.949Z, duração 8 s.

#### Passos

1. ok: Preparar setor conectado com um atendente (639 ms)
2. ok: Mensagem do cliente chega à fila (34 ms)
3. ok: Atendente assume e responde duas vezes (540 ms): `01-mensagens-enviadas.png`
4. ok: O menu da mensagem oferece Responder, Editar e Excluir (274 ms): `02-menu-da-mensagem.png`
5. ok: Editar: a faixa "Editando", o rascunho preservado e Cancelar (552 ms): `03-edicao-no-compositor.png`
6. ok: Editar e salvar: etiqueta Editada nas duas sessões (648 ms): `04-mensagem-editada.png`
7. ok: Recusa do WhatsApp: aviso, texto preservado e faixa aberta (601 ms): `05-recusa-do-whatsapp.png`
8. ok: Excluir: a janela oferece as duas opções e Cancelar não exclui (543 ms): `06-janela-de-exclusao.png`
9. ok: Excluir para mim: aviso no lugar do conteúdo, nas duas sessões (886 ms): `07-mensagem-ocultada.png`
10. ok: Cliente edita e exclui no WhatsApp: conteúdo conhecido com etiqueta (486 ms): `08-alteracao-externa.png`
11. ok: Estado final no banco (463 ms)

#### Estado final observado

Mensagens do chamado:

```json
[
  {
    "body": "Preciso do boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "customer",
    "origin": "customer"
  },
  {
    "body": "*Atendente1 476950036:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": null,
    "deletion_origin": null,
    "origin": "agent"
  },
  {
    "body": "*Atendente1 476950036:*\nMensagem enviada por engano",
    "edited": false,
    "deletion_scope": "local",
    "deletion_origin": "agent",
    "origin": "agent"
  }
]
```

Ações (message_actions):

```json
[
  {
    "kind": "edit",
    "status": "accepted"
  },
  {
    "kind": "edit",
    "status": "refused"
  },
  {
    "kind": "delete_local",
    "status": "accepted"
  }
]
```

## Jornada edit-delete-sent-message: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:28:04.968Z, duração 5 s.

#### Passos

1. ok: Preparar setor conectado com dois atendentes (920 ms)
2. ok: Mensagem do cliente chega à fila (39 ms)
3. ok: Atendente assume e responde (397 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (17 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (324 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (141 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (29 ms)
8. ok: Segunda mensagem é excluída só no XET (743 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (928 ms)

#### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 15,
    "body": "*Atendente1 484969465:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 16,
    "body": "*Atendente1 484969465:*\nMensagem por engano",
    "edited": false,
    "deletion_scope": "local",
    "deletion_origin": "agent",
    "status": "sent"
  }
]
```

Ações (message_actions):

```json
[
  {
    "message_id": 15,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 15,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 15,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 16,
    "kind": "delete_local",
    "status": "accepted"
  }
]
```

Versões e exclusão da primeira (message_changes):

```json
[
  {
    "kind": "original",
    "origin": "agent",
    "deletion_scope": null
  },
  {
    "kind": "edit",
    "origin": "agent",
    "deletion_scope": null
  },
  {
    "kind": "deletion",
    "origin": "agent",
    "deletion_scope": "everyone"
  }
]
```

Auditoria:

```json
[
  {
    "entity_id": 15,
    "action": "message_edited"
  },
  {
    "entity_id": 15,
    "action": "message_deleted"
  },
  {
    "entity_id": 16,
    "action": "message_deleted"
  }
]
```

## Jornada final-routes: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:28:10.323Z, duração 5 s.

#### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (1373 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (1265 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (444 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (723 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (359 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (207 ms)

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

## Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:18.333Z, duração 8 s.

#### Passos

1. ok: Preparar setor, um contato com quatro chamados encerrados e outro contato na fila (1770 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (14 ms)
3. ok: Assumir o chamado e abrir a aba Histórico (461 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1503 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (840 ms): `03-vazio-e-limpar.png`
6. ok: Abrir um resultado e voltar para a conversa de onde saiu (563 ms)
7. ok: Trocar de chamado atualiza o contato e limpa a busca (767 ms): `04-trocar-de-chamado.png`
8. ok: No celular, a aba entra na fileira do painel e as quatro abas cabem (261 ms): `05-celular.png`
9. ok: Estado final no banco (499 ms)

#### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 23,
    "status": "in_progress"
  },
  "setor": "Setor 558334403",
  "orgao": "Prefeitura 558335232"
}
```

## Jornada instalar-como-app: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:34:23.249Z, duração 3 s.

#### Passos

1. ok: Preparar um setor com um atendente (616 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (84 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (115 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (95 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (333 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (245 ms)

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

## Jornada lancamento-em-lote: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:38.943Z, duração 9 s.

#### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1545 ms)
2. ok: Administrador abre Configurações › Sistema legado (599 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (198 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (431 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5288 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (304 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (215 ms)

#### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-10T15:33:47.844615+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 818944826"
```

## Jornada mesclado-no-atendimento: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:48.641Z, duração 4 s.

#### Passos

1. ok: Preparar um atendimento encerrado mesclado num chamado pendente (1303 ms)
2. ok: Atendimentos: o mesclado aparece com a situação Mesclado e o link para o original (421 ms): `01-lista-com-mesclado.png`
3. ok: O link da lista abre o chamado original, já encerrado, em Atendimentos (237 ms): `02-original-em-atendimentos.png`
4. ok: A ficha do mesclado só avisa a mesclagem, com o link, sem conversa e sem Corrigir (501 ms): `03-ficha-do-mesclado.png`
5. ok: O histórico do contato mostra o mesclado com a situação Mesclado (198 ms): `04-historico-do-contato.png`
6. ok: Estado final no banco (425 ms)

#### Estado final observado

Chamado mesclado (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"merged\",\"merged_into_ticket_id\":62}]"
```

Chamado original (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"resolved\",\"subject\":\"Comprovante de férias\"}]"
```

## Jornada mesclar-encerrado-em-pendente: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:26.429Z, duração 7 s.

#### Passos

1. ok: Preparar setor com módulo e órgão, com o contato cadastrado e a primeira mensagem (886 ms)
2. ok: Atendente assume o chamado A e o coloca como pendente, com motivo (920 ms): `01-a-pendente.png`
3. ok: Cliente volta a escrever e o chamado B entra na Fila (441 ms): `02-b-na-fila.png`
4. ok: Atendente assume B e encerra o atendimento com assunto e resolução (967 ms): `03-b-formulario-de-encerramento.png`
5. ok: Em Atendimentos, abre o encerrado e usa Mesclar em pendente com A escolhido (815 ms): `04-janela-mesclar-em-pendente.png`
6. ok: A abre como Encerrado, com os dados de B, as mensagens dos dois na ordem e o aviso (227 ms): `05-a-encerrado-com-as-mensagens-dos-dois.png`
7. ok: B aparece em Atendimentos como Mesclado, com o link para A (374 ms): `06-b-mesclado-com-link-para-a.png`
8. ok: A não está mais na aba Pendentes (288 ms): `07-pendentes-vazio.png`
9. ok: Estado final no banco: A encerrado com os dados de B, B mesclado em A (662 ms)

#### Estado final observado

Chamado A encerrado com os dados de B:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Comprovante de férias",
  "resolution": "Comprovante enviado por e-mail, a pedido da servidora.",
  "organization": "Prefeitura 566430419",
  "closed_by": "Atendente1 566429723",
  "merged_into_ticket_id": null,
  "messages": 2
}
```

Chamado B mesclado:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 25,
  "messages": 0
}
```

Auditoria do pendente, do encerramento e da mesclagem:

```json
[
  {
    "ticket_id": 25,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 33,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 25,
    "action": "ticket_pending",
    "changes": {
      "status": {
        "to": "pending",
        "from": "in_progress"
      },
      "assignee_id": {
        "to": null,
        "from": 33
      }
    },
    "reason": "Aguardando o órgão confirmar o número antigo do protocolo"
  },
  {
    "ticket_id": 26,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 33,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 26,
    "action": "ticket_closed",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "subject": {
        "to": "Comprovante de férias",
        "from": null
      },
      "ended_at": {
        "to": "2026-12-10T15:29:30.517841Z",
        "from": null
      },
      "module_ids": {
        "to": [
          8
        ],
        "from": []
      },
      "resolution": {
        "to": "Comprovante enviado por e-mail, a pedido da servidora.",
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 26,
    "action": "ticket_merged",
    "changes": {
      "subject": {
        "to": null,
        "from": "Comprovante de férias"
      },
      "module_ids": {
        "to": [],
        "from": [
          8
        ]
      },
      "resolution": {
        "to": null,
        "from": "Comprovante enviado por e-mail, a pedido da servidora."
      },
      "message_ids": {
        "to": [
          31
        ],
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": "resolved"
      },
      "merged_into_ticket_id": {
        "to": 25,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 25,
    "action": "ticket_closed_by_merge",
    "changes": {
      "status": {
        "to": "closed",
        "from": "pending"
      },
      "subject": {
        "to": "Comprovante de férias",
        "from": null
      },
      "ended_at": {
        "to": "2026-12-10T15:29:30.517841Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-10T15:29:30.517841Z",
        "from": null
      },
      "module_ids": {
        "to": [
          8
        ],
        "from": null
      },
      "resolution": {
        "to": "Comprovante enviado por e-mail, a pedido da servidora.",
        "from": null
      },
      "assignee_id": {
        "to": 33,
        "from": null
      },
      "closed_by_id": {
        "to": 33,
        "from": null
      },
      "closure_type": {
        "to": "resolved",
        "from": null
      },
      "merged_protocol": {
        "to": "2026-000026",
        "from": null
      },
      "merged_ticket_id": {
        "to": 26,
        "from": null
      }
    },
    "reason": null
  }
]
```

## Jornada mesclar-novo-em-encerrado: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:32:09.526Z, duração 11 s.

#### Passos

1. ok: Preparar setor com de-para, dois encerrados lançáveis e o chamado novo na Fila (2715 ms)
2. ok: O robô reserva os dois encerrados: o último, que a Fila mostra, fica em envio ao 4R (21 ms)
3. ok: A Fila mostra o retorno e o × bloqueia o último encerrado em envio (439 ms): `01-fila-x-enviando-bloqueado.png`
4. ok: Depois do envio, o × mostra o lançamento e mescla sem assumir (645 ms): `02-fila-x-lancado.png`
5. ok: Mesclar sem assumir leva as mensagens para o encerrado, com o aviso (176 ms): `03-destino-com-a-conversa-incorporada.png`
6. ok: O chamado novo aparece em Atendimentos como Mesclado, com o link (431 ms): `04-novo-mesclado-com-link.png`
7. ok: Sem encerrado elegível, a janela do × só oferece cancelar (434 ms): `05-sem-destino-so-cancelar.png`
8. ok: O cliente volta a falar e o atendente assume o chamado novo (855 ms): `06-assumido-com-a-acao.png`
9. ok: A janela marca o último encerrado e bloqueia o outro destino em envio ao 4R (867 ms): `07-destino-enviando-bloqueado.png`
10. ok: Depois do envio, a janela mostra o lançamento, pergunta se edita e mescla com a resolução nova (1230 ms): `08-pergunta-editar-resolucao.png`, `09-edicao-com-a-resolucao-atual.png`
11. ok: O destino abre com a resolução editada, a conversa e o histórico (229 ms): `10-destino-com-resolucao-editada-e-historico.png`
12. ok: Estado final no banco: os dois destinos preservados e nada foi ao 4R nem ao cliente (1353 ms)

#### Estado final observado

Destino da Fila preservado, com o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Comprovante de rendimentos",
  "resolution": "Comprovante enviado pelo portal.",
  "closed_at": "2026-12-10 15:32:11.470726+00",
  "ended_at": "2026-12-10 15:32:14.304015+00",
  "merged_into_ticket_id": null,
  "messages": 2
}
```

Destino depois de assumir, com a resolução editada e o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Segunda via do contracheque de março",
  "resolution": "Resolvido com o contato e a segunda via enviada por e-mail.",
  "closed_at": "2026-12-10 15:32:11.223962+00",
  "ended_at": "2026-12-10 15:32:18.334047+00",
  "merged_into_ticket_id": null,
  "messages": 3
}
```

Chamados novos mesclados:

```json
[
  {
    "id": 45,
    "protocol": "2026-000045",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 44,
    "subject": null,
    "resolution": null,
    "messages": 0
  },
  {
    "id": 47,
    "protocol": "2026-000047",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 43,
    "subject": null,
    "resolution": null,
    "messages": 0
  }
]
```

Lançamentos preservados; nenhum criado para os chamados novos:

```json
[
  {
    "ticket_id": 43,
    "status": "launched",
    "legacy_number": "100043",
    "launched_at": "2026-12-10 15:32:17.190571+00"
  },
  {
    "ticket_id": 44,
    "status": "launched",
    "legacy_number": "100044",
    "launched_at": "2026-12-10 15:32:13.784031+00"
  }
]
```

Nenhuma mensagem enviada ao cliente:

```json
{
  "n": 0
}
```

Auditoria da mesclagem e da edição da resolução:

```json
[
  {
    "ticket_id": 43,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 63,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 43,
    "action": "ticket_closed",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "subject": {
        "to": "Segunda via do contracheque de março",
        "from": null
      },
      "ended_at": {
        "to": "2026-12-10T15:32:11.223962Z",
        "from": null
      },
      "module_ids": {
        "to": [
          9
        ],
        "from": []
      },
      "resolution": {
        "to": "Enviada por e-mail, a pedido da servidora.",
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 44,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 63,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 44,
    "action": "ticket_closed",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "subject": {
        "to": "Comprovante de rendimentos",
        "from": null
      },
      "ended_at": {
        "to": "2026-12-10T15:32:11.470726Z",
        "from": null
      },
      "module_ids": {
        "to": [
          9
        ],
        "from": []
      },
      "resolution": {
        "to": "Comprovante enviado pelo portal.",
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 45,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "queued"
      },
      "ended_at": {
        "to": "2026-12-10T15:32:14.304015Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-10T15:32:14.304015Z",
        "from": null
      },
      "assignee_id": {
        "to": 63,
        "from": null
      },
      "message_ids": {
        "to": [
          59
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 63,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 44,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 44,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-10T15:32:14.304015Z",
        "from": "2026-12-10T15:32:11.470726Z"
      },
      "merged_protocol": {
        "to": "2026-000045",
        "from": null
      },
      "merged_ticket_id": {
        "to": 45,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 47,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 63,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 43,
    "action": "ticket_corrected",
    "changes": {
      "resolution": {
        "to": "Resolvido com o contato e a segunda via enviada por e-mail.",
        "from": "Enviada por e-mail, a pedido da servidora."
      }
    },
    "reason": "Mesclagem do chamado «2026-000047»"
  },
  {
    "ticket_id": 47,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-10T15:32:18.334047Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-10T15:32:18.334047Z",
        "from": null
      },
      "message_ids": {
        "to": [
          61,
          62
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 63,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 43,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 43,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-10T15:32:18.334047Z",
        "from": "2026-12-10T15:32:11.223962Z"
      },
      "merged_protocol": {
        "to": "2026-000047",
        "from": null
      },
      "merged_ticket_id": {
        "to": 47,
        "from": null
      }
    },
    "reason": null
  }
]
```

## Jornada message-revisions: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:33.402Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado com um atendente (607 ms)
2. ok: Mensagem do cliente chega à fila (37 ms)
3. ok: Atendente assume e vê a mensagem original (235 ms): `01-mensagem-original.png`
4. ok: Cliente edita no WhatsApp: a conversa mostra a versão nova sem recarregar (147 ms): `02-mensagem-editada.png`
5. ok: Reentrega e edição atrasada não mudam a versão atual (356 ms)
6. ok: Cliente apaga para todos: o conteúdo conhecido continua na conversa (411 ms): `03-mensagem-apagada-pelo-cliente.png`
7. ok: Estado final no banco (686 ms)

#### Estado final observado

Mensagem:

```json
{
  "id": 32,
  "body": "Preciso do balancete de outubro",
  "edited": true,
  "deletion_scope": "everyone",
  "deletion_origin": "customer"
}
```

Versões e exclusão (message_changes):

```json
[
  {
    "kind": "edit",
    "origin": "customer",
    "body": "versão antiga atrasada"
  },
  {
    "kind": "original",
    "origin": "customer",
    "body": "Preciso do balancete de setembro"
  },
  {
    "kind": "edit",
    "origin": "customer",
    "body": "Preciso do balancete de outubro"
  },
  {
    "kind": "deletion",
    "origin": "customer",
    "body": null
  }
]
```

Chamados do setor:

```json
[
  {
    "status": "in_progress"
  }
]
```

## Jornada pendente-retomada: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:40.727Z, duração 7 s.

#### Passos

1. ok: Preparar setor com atendente e supervisor, e a primeira mensagem do cliente (628 ms)
2. ok: Atendente assume o chamado A e o coloca como pendente, com motivo (859 ms)
3. ok: A aparece na aba Pendentes com protocolo, motivo, quem marcou e o Retomar (202 ms): `01-aba-pendentes.png`
4. ok: Supervisor vê o chamado no quadro Pendentes do Dashboard (543 ms): `02-dashboard-pendentes.png`
5. ok: Cliente volta a escrever e o chamado B entra na Fila (427 ms): `03-b-na-fila.png`
6. ok: Atendente assume B, vê o aviso de pendente e retoma A pela janela (745 ms): `04-aviso-do-pendente.png`, `05-janela-retomar.png`
7. ok: A abre com as mensagens dos dois na ordem do tempo e os avisos (298 ms): `06-a-com-as-mensagens-dos-dois.png`
8. ok: B aparece em Atendimentos como Mesclado, com o link para A (466 ms): `07-b-mesclado-na-lista.png`, `08-link-para-o-original.png`
9. ok: Estado final no banco: A em atendimento com as mensagens dos dois, B mesclado nele (721 ms)

#### Estado final observado

Chamado A retomado:

```json
{
  "status": "in_progress",
  "closure_type": null,
  "assignee": "Atendente1 580728193",
  "messages": 2
}
```

Chamado B mesclado:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 28,
  "messages": 0
}
```

Auditoria do pendente e da mesclagem:

```json
[
  {
    "ticket_id": 28,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 37,
        "from": null
      }
    }
  },
  {
    "ticket_id": 28,
    "action": "ticket_pending",
    "changes": {
      "status": {
        "to": "pending",
        "from": "in_progress"
      },
      "assignee_id": {
        "to": null,
        "from": 37
      }
    }
  },
  {
    "ticket_id": 29,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 37,
        "from": null
      }
    }
  },
  {
    "ticket_id": 29,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-10T15:29:45.527513Z",
        "from": null
      },
      "message_ids": {
        "to": [
          34
        ],
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 28,
        "from": null
      }
    }
  },
  {
    "ticket_id": 28,
    "action": "ticket_resumed_by_merge",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "pending"
      },
      "assignee_id": {
        "to": 37,
        "from": null
      },
      "merged_protocol": {
        "to": "2026-000029",
        "from": null
      },
      "merged_ticket_id": {
        "to": 29,
        "from": null
      }
    }
  }
]
```

## Jornada receive-and-assign: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:47.537Z, duração 8 s.

#### Passos

1. ok: Preparar setor conectado, dois atendentes e um supervisor (976 ms)
2. ok: Atendente entra na tela Chamados e vê a fila vazia (110 ms): `01-fila-vazia.png`
3. ok: Mensagem de número desconhecido entra na fila sem recarregar (182 ms): `02-mensagem-na-fila.png`
4. ok: Reentrega da mesma mensagem não gera efeito (279 ms)
5. ok: Segunda mensagem entra no mesmo chamado, sem abrir outro (316 ms): `03-mesmo-chamado.png`
6. ok: Atendente assume pela fila e cai no chamado (309 ms): `04-conversa-assumida.png`
7. ok: Colega com a tela desatualizada perde a disputa e é avisada (167 ms): `05-disputa-perdida.png`
8. ok: Duas pessoas assumindo ao mesmo tempo: só uma consegue (494 ms)
9. ok: Em Meus chamados o chamado está com o responsável, fora da fila (136 ms): `06-meus-chamados.png`
10. ok: Atendente assume outro chamado pela fila, sem chamado aberto (317 ms): `07-assumido-pela-fila.png`
11. ok: Outro setor não vê a fila nem abre o chamado (1384 ms): `08-outro-setor-nao-ve.png`
12. ok: Estado final no banco (1132 ms)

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
  "protocol": "2026-000030",
  "status": "in_progress",
  "assignee": "Atendente1 587538226",
  "has_assigned_at": true
}
```

Auditoria do chamado:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 587538226"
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

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:55.385Z, duração 7 s.

#### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (610 ms)
2. ok: Sem assumir, não há como responder (712 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (146 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (382 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (301 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (687 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (89 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (179 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (471 ms)
10. ok: Pela API, quem não é responsável também é recusado (480 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (392 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (672 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (285 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (234 ms)

#### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 40,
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
    "body": "*Atendente1 595386808:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 595386808:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 595386808:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 595386808:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```

## Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:52.957Z, duração 13 s.

#### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (3799 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (635 ms): `01-lista-com-os-seis-estados.png`
3. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (673 ms): `02-motivo-pelo-mouse.png`, `03-motivo-pelo-teclado.png`
4. ok: Tentar de novo leva o Erro para Na fila com o dado da API (428 ms): `04-depois-do-tentar-de-novo.png`
5. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (746 ms): `05-fila-pausada-aviso.png`
6. ok: Colocar na fila funciona com a fila pausada (485 ms): `06-colocado-na-fila-pausado.png`
7. ok: No celular os cartões mostram o estado e o toque abre o motivo (743 ms): `07-cartoes-no-celular.png`, `08-toque-no-erro-celular.png`, `09-aviso-da-pausa-celular.png`
8. ok: Supervisor marca Lançado manualmente com o número e desfaz (1460 ms): `10-lancado-manualmente.png`, `11-lancado-manualmente-desfeito.png`
9. ok: Administrador vê a coluna no setor do chamado (494 ms): `12-admin-coluna.png`
10. ok: Atendente vê a coluna só nos chamados que ele encerrou, com a ação Lançado manualmente (718 ms): `13-atendente.png`, `14-atendente-celular.png`
11. ok: Estado final no banco (917 ms)

#### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000064\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000065\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000066\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000067\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\",\"marked\":false},{\"protocol\":\"2026-000068\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000070\",\"status\":\"manual\",\"reserved\":false,\"legacy_number\":\"4788\",\"marked\":true},{\"protocol\":\"2026-000071\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```

## Jornada transcricao-de-audio: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:30:03.043Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado com um atendente (617 ms)
2. ok: Áudio do cliente chega à fila (20 ms)
3. ok: Atendente assume e vê o botão Transcrever no balão do áudio (334 ms): `01-sem-transcricao-transcrever.png`
4. ok: O clique mostra Transcrevendo… e o texto aparece sozinho (353 ms): `02-transcrevendo.png`, `03-texto.png`
5. ok: A falha mostra o aviso e Tentar de novo, e o novo clique transcreve (596 ms): `04-falha.png`, `05-tentar-de-novo.png`
6. ok: Áudio acima de 10 minutos mostra o aviso, sem botão (214 ms): `06-longo-demais.png`
7. ok: O texto continua lá ao reabrir a conversa (401 ms): `07-reaberto.png`
8. ok: Estado final no banco (255 ms)

#### Estado final observado

Mensagens de áudio e transcrições:

```json
[
  {
    "direction": "inbound",
    "status": "done",
    "text": "Transcrição de teste do áudio."
  },
  {
    "direction": "inbound",
    "status": "done",
    "text": "Transcrição de teste do áudio."
  },
  {
    "direction": "inbound",
    "status": "sem pedido",
    "text": null
  }
]
```

## Jornada transfer: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:31:55.871Z, duração 13 s.

#### Passos

1. ok: Preparar dois setores conectados, pessoas e dois chamados na fila (1556 ms)
2. ok: Atendente assume o chamado (221 ms)
3. ok: Colega acompanha, sem poder responder nem transferir (430 ms): `01-colega-antes.png`
4. ok: Responsável transfere para o colega e perde a resposta (1138 ms): `02-escolher-destino.png`, `03-depois-de-transferir.png`
5. ok: Novo responsável passa a responder, sem recarregar (259 ms): `04-novo-responsavel-responde.png`
6. ok: Pela API, o responsável anterior é recusado (22 ms)
7. ok: Supervisor transfere o chamado de outra pessoa (1150 ms): `05-supervisor-transferiu.png`
8. ok: Estado final da transferência no banco, com o histórico preservado (470 ms)
9. ok: Responsável assume um segundo chamado para mandar a outro setor (466 ms)
10. ok: Transferência para outro setor é sem formulário e encerra a origem (1290 ms): `06-janela-outro-setor.png`, `07-origem-no-historico.png`
11. ok: Destino recebe na fila, assume e responde (988 ms): `08-destino-na-fila.png`, `09-destino-responde.png`
12. ok: Estado final da transferência entre setores no banco (460 ms)
13. ok: Chamado de origem abre a ficha só leitura, com o destino na cadeia (368 ms): `10-ficha-origem.png`
14. ok: Destino cancela o chamado novo e a ficha dele traz a origem (1378 ms): `11-ficha-destino-com-origem.png`, `12-ficha-origem-pelo-destino.png`
15. ok: Estado final do destino cancelado no banco (231 ms)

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
  "assignee": "Atendente1 715871284",
  "messages": 2
}
```

Auditoria da transferência:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 715871284",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 58,
        "from": null
      }
    }
  },
  {
    "action": "ticket_transferred_user",
    "actor": "Atendente1 715871284",
    "changes": {
      "assignee_id": {
        "to": 59,
        "from": 58
      }
    }
  },
  {
    "action": "ticket_transferred_user",
    "actor": "Supervisor 715871284",
    "changes": {
      "assignee_id": {
        "to": 58,
        "from": 59
      }
    }
  }
]
```

Origem e destino:

```json
[
  {
    "sector": "Setor 715871284",
    "status": "closed",
    "closure_type": "transferred",
    "previous_ticket_id": null,
    "subject": null,
    "transfer_reason": "Folha de março é com o outro setor.",
    "organization_id": null
  },
  {
    "sector": "Setor 715872468",
    "status": "in_progress",
    "closure_type": null,
    "previous_ticket_id": 41,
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
        "to": 58,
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
        "to": "2026-12-10T15:32:04.698833Z",
        "from": null
      },
      "sector_id": {
        "to": 27,
        "from": 26
      },
      "closure_type": {
        "to": "transferred",
        "from": null
      },
      "next_ticket_id": {
        "to": 42,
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
  "previous_ticket_id": 41
}
```
