# Verificação run-20270101-231504

- Commit: `2345a8b000a0ceb208b177bc221c478f7f62a5cc` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2027-01-01 23:15:04 -0300
- Resumo gerado em: 2027-01-01 23:16:13 -0300
- WhatsApp: simulado pelo adaptador falso; nada aqui prova o WhatsApp real.

Commit: 2345a8b000a0ceb208b177bc221c478f7f62a5cc. Worktree: clean. Level: journeys. Comparação: ddd5d516 (base), só na jornada de tamanho.

## QA rodada 2: foco depois de trocar Por página com a resposta retida

| Execução | Commit | Durante a retenção | Depois da resposta | Após um Tab |
| --- | --- | --- | --- | --- |
| `qa-994-r2-tamanho` (computador e celular) | `2345a8b0` | `BODY` | `BODY` | cabeçalho (Notificações / Abrir menu) |
| `base-ddd5d516-tamanho` (computador e celular) | `ddd5d516` | Por página | Por página | botão Página 1 |

As jornadas de tamanho só observam o foco: o "PASSOU" delas quer dizer que o percurso foi até o fim, não que o foco foi preservado. Em `2345a8b0` o foco se perde.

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
| qa-994-r2 (fora do mapa) | PASSOU | 8 | `evidence/qa-994-r2/` |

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

- Linhas de erro no log do backend: 1, sendo 1 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20270101-231504/logs/backend.log`

## Detalhe de cada jornada

## Jornada consult-closed-tickets: PASSOU

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:16:05.624Z, duração 8 s.

#### Passos

1. ok: Preparar dois setores, órgãos, contatos e chamados encerrados (1436 ms)
2. ok: Atendente abre Atendimentos: só encerrados, mais recentes primeiro, situação de cada um (171 ms): `01-lista-atendente.png`
3. ok: Busca e filtros no cabeçalho: texto sem acento, responsável, módulo, assunto e período (2414 ms): `02-filtro-modulo-e-etiqueta.png`, `03-assunto-com-sugestao.png`, `04-periodo-sem-resultado.png`
4. ok: Ordem e endereço: escolher Contato crescente ordena e guarda; recarregar mantém (500 ms): `05-ordem-e-busca-no-endereco.png`
5. ok: Clicar na linha abre a ficha só leitura em /atendimentos/:id (188 ms): `06-ficha.png`
6. ok: No celular, o botão Filtros mostra a contagem e filtra pelo painel (397 ms): `07-celular-painel-filtros.png`
7. ok: Administrador: coluna Setor, Responsável e Módulos travados até escolher o setor (1638 ms): `08-admin-travado.png`, `09-admin-filtrado.png`
8. ok: Estado final no banco e na API (162 ms)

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

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:16:01.575Z, duração 4 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (298 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (239 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (151 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (507 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (394 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1604 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (149 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000022",
    "status": "in_progress",
    "assignee": "atendente1.161576947@verify.test",
    "sector_id": 2
  },
  {
    "protocol": "2027-000023",
    "status": "in_progress",
    "assignee": "admin.161581180@verify.test",
    "sector_id": 2
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 161576947:*\nBom dia, seu chamado foi aberto na verificação 161577990."
  },
  {
    "body": "*Administrador 161577990:*\nBom dia, falei com a câmara na verificação 161577990."
  }
]
```

## Jornada qa-994-r2: PASSOU

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:15:13.901Z, duração 47 s.

#### Passos

1. ok: Preparar 75 órgãos e 21 chamados encerrados (1164 ms)
2. ok: Órgãos computador: Enter/Espaço repetidos em Próxima, Anterior e números, inclusive nos limites (10617 ms): `01-computador-foco-proxima-p4.png`, `02-computador-ultima-pagina.png`, `03-computador-foco-numero.png`, `04-computador-troca-retida.png`
3. ok: Atendimentos computador: filtro retido e 500 mantêm bloqueio; erro persistente e recuperação (11028 ms): `05-computador-filtro-pendente.png`, `06-computador-apos-500.png`, `07-computador-erro-persistente.png`, `08-computador-recuperado.png`
4. ok: Órgãos celular: Enter/Espaço repetidos em Próxima, Anterior e números, inclusive nos limites (10275 ms): `09-celular-foco-proxima-p4.png`, `10-celular-ultima-pagina.png`, `11-celular-foco-numero.png`, `12-celular-troca-retida.png`
5. ok: Atendimentos celular: filtro retido e 500 mantêm bloqueio; erro persistente e recuperação (10758 ms): `13-celular-filtro-pendente.png`, `14-celular-apos-500.png`, `15-celular-erro-persistente.png`, `16-celular-recuperado.png`
6. ok: Contatos: Enter em Próxima e Anterior mantém foco (1745 ms): `17-contatos-foco.png`
7. ok: Novo chamado: Enter em Próxima e Anterior mantém foco (1671 ms): `18-novo-chamado-foco.png`
8. ok: Conferência do foco e estado no banco (80 ms)

#### Estado final observado

Foco observado:

```json
[
  {
    "label": "computador: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Space → página 4",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 5",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 6",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 7",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 8",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: Enter em Próxima na última página não avança e mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: Enter → página 7",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 6",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 5",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 4",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 3",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 1",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: Enter em Anterior na primeira página mantém foco",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 2",
    "got": "BUTTON Página 2",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 1",
    "got": "BUTTON Página 1",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "computador: troca de página retida mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: teclas durante a retenção não avançam (endereço)",
    "got": "?pagina=2",
    "ok": true
  },
  {
    "label": "computador após liberar: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: foco após trocar Por página pelo teclado (informativo)",
    "got": "BUTTON Por página",
    "ok": true
  },
  {
    "label": "computador pendente: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador após 500: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador recuperado: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador recuperado: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Space → página 4",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 5",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 6",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 7",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 8",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter em Próxima na última página não avança e mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter → página 7",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 6",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 5",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 4",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 3",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 1",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter em Anterior na primeira página mantém foco",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 2",
    "got": "BUTTON Página 2",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 1",
    "got": "BUTTON Página 1",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "celular: troca de página retida mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: teclas durante a retenção não avançam (endereço)",
    "got": "?pagina=2",
    "ok": true
  },
  {
    "label": "celular após liberar: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: foco após trocar Por página pelo teclado (informativo)",
    "got": "BUTTON Por página",
    "ok": true
  },
  {
    "label": "celular pendente: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular após 500: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular recuperado: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular recuperado: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "Contatos: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "Contatos: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "Contatos: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "Novo chamado: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "Novo chamado: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "Novo chamado: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  }
]
```

Totais:

```json
[
  {
    "closed": 21,
    "orgs": 75
  }
]
```
