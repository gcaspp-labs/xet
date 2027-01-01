# Verificação run-20270101-093602

Commit: d510426d6f5262fe8eb9eba99a7a35ef22944146. Worktree: clean. Level: journeys.

Matriz de rotas, indicador, retry, login e comparativo gzip: `qa-independente/summary.md`.

- Commit: `d510426d6f5262fe8eb9eba99a7a35ef22944146` (branch `HEAD`)
- Arquivos sem commit na subida: 0
- Início: 2027-01-01 09:36:02 -0300
- Resumo gerado em: 2027-01-01 09:58:01 -0300
- WhatsApp: simulado pelo adaptador falso; nada aqui prova o WhatsApp real.

## Flows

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
| qa-independente (fora do mapa) |  | 0 | `evidence/qa-independente/` |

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
- Log: `.verify-app/runs/run-20270101-093602/logs/backend.log`

## Cleanup

- Nenhum processo da execução ficou para trás.
- Nenhum contêiner da execução ficou para trás.
- Portas 26440 29090 29091 26173 livres.
- Evidências preservadas: 48 arquivo(s) em .verify-app/runs/run-20270101-093602/evidence.

## Detalhe de cada jornada

## Jornada contatos: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:36:27.045Z, duração 4 s.

#### Passos

1. ok: Preparar setor, órgãos e contatos (366 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (182 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (147 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (598 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (380 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1586 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (225 ms)

#### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000008",
    "status": "in_progress",
    "assignee": "atendente1.987046989@verify.test",
    "sector_id": 6
  },
  {
    "protocol": "2027-000009",
    "status": "in_progress",
    "assignee": "admin.987051372@verify.test",
    "sector_id": 6
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 987046989:*\nBom dia, seu chamado foi aberto na verificação 987047386."
  },
  {
    "body": "*Administrador 987047386:*\nBom dia, falei com a câmara na verificação 987047386."
  }
]
```

## Jornada conversas-menu: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:36:15.376Z, duração 2 s.

#### Passos

1. ok: Preparar setor e atendente (338 ms)
2. ok: Abrir Chamados pelo menu (99 ms): `01-conversas-vazia.png`
3. ok: Abrir um chamado e conferir os temas (1084 ms): `02-fila-com-chamado.png`, `03-conversa-claro.png`, `04-conversa-escuro.png`, `05-conversa-alto-contraste.png`
4. ok: Estado final do setor (113 ms)

#### Estado final observado

Chamados em atendimento no setor:

```json
{
  "quantidade": 1
}
```

## Jornada final-routes: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:36:11.996Z, duração 3 s.

#### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (745 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (676 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (240 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (485 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (251 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (108 ms)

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

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:36:31.301Z, duração 1 s.

#### Passos

1. ok: Preparar um setor com um atendente (346 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (63 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (62 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (48 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (153 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (114 ms)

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

## QA independente #986 (d510426d, base 4e9a9d76)

Build de produção com vite preview, adaptador falso. Chromium e Firefox do Playwright no host Linux; WebKit do Playwright 1.64.1 em contêiner (podman). Não é Safari nem iPhone real.

### Rotas e sessão (head x base)
29 endereços x anônimo, sessão inválida, atendente, supervisor, administrador. /api/auth/me retido 350 ms para registrar o que já tinha sido pedido.

- Chromium: 145 combinações, 0 divergências.
- WebKit: 145 combinações, 0 divergências.
- Firefox: 145 combinações, 0 divergências na segunda rodada. A primeira acusou 1 (sessão inválida em /contatos?x=1#y, head ainda em /contatos na amostra); a repetição isolada foi 20/20 para /login no head e na base. Atribuído à minha amostragem por networkidle.

### Indicador com módulo carregado (32 remontagens e primeiras visitas, incluindo voltar)
- d510426d: 0 inserções nos três motores.
- Controle em cópia temporária sem o cache (fora do worktree): 31 inserções no Chromium. O detector enxerga o defeito.

### Retry na mesma aba (abort e 404, segunda falha antes de recuperar, teclado)
Navegação admin, link direto comum e admin, inválido com prefixo protegido, login.
- Chromium 10/10, Firefox 10/10, WebKit 10/10: foco no botão após a segunda falha, foco no conteúdo ao recuperar, 0 recargas, 0 erros de página.

### Senha errada com resposta atrasada (3 motores)
Sem status de carregamento, valores e foco mantidos, nenhum módulo adiado; a senha certa em seguida entra.

### Comparativo (Chromium, 7 alternadas, cache desabilitado, CDP, HTTP/1.1)
gzip = soma dos .js únicos pedidos, comprimidos com node:zlib.

```
sem limite | /login | ms 175 -> 104 | JS 1 -> 3 | gzip 478620 -> 185111
sem limite | / anônimo | ms 177 -> 112 | JS 1 -> 3 | gzip 478620 -> 185111
sem limite | /chamados/2 | ms 246 -> 278 | JS 1 -> 4 | gzip 478620 -> 466524
100ms 10Mbit | /login | ms 732 -> 459 | JS 1 -> 3 | gzip 478620 -> 185111
100ms 10Mbit | / anônimo | ms 887 -> 612 | JS 1 -> 3 | gzip 478620 -> 185111
100ms 10Mbit | /chamados/2 | ms 1493 -> 1214 | JS 1 -> 4 | gzip 478620 -> 466524
300ms 1,6Mbit | /login | ms 3236 -> 1744 | JS 1 -> 3 | gzip 478620 -> 185111
300ms 1,6Mbit | / anônimo | ms 3993 -> 2502 | JS 1 -> 3 | gzip 478620 -> 185111
300ms 1,6Mbit | /chamados/2 | ms 4494 -> 4515 | JS 1 -> 4 | gzip 478620 -> 466524
```

Não comparar os tempos com os números HTTP/2 do corpo do PR. A spec não fixa limite.

### Suíte e jornadas
- make test-e2e (carregamento, versão, auth, rotas, sidebar, dashboard): 84 passed.
- Jornadas final-routes, conversas-menu, receive-and-assign, reply, contatos, instalar-como-app: 6/6.
- CI do SHA: verde.

### Achados de Padrões e evidência 8281063549
- 8271256176 / 8267689265, item 1 (observador exigia texto): resolvido; o teste conta a inserção de qualquer [role=status].
- Item 2 (blocos pageLoader repetidos, exports sem uso): resolvido por leitura; tipos e lint no CI verdes.
- gateAuthMe substitui os quatro preparos repetidos. Item 3 (prefixo) continua resolvido: /contatos/abc não antecipa.
- Evidência 8281063549: commit e árvore e5dd911f conferem; imagens abrem e batem com os passos. Os "recuperado" do WebKit foram capturados antes dos dados da lista chegarem (título e ações visíveis). entry-measurement, flash-mutation e webkit-retry aparecem sem resultado na tabela por serem pastas de resumo.

### Log
1 ERROR: list closed tickets: context canceled (requisição cancelada pelo cliente). 1 WARN: envio com setor desconectado, falha provocada pela jornada reply.

## Jornada receive-and-assign: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:36:17.745Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, dois atendentes e um supervisor (494 ms)
2. ok: Atendente entra na tela Chamados e vê a fila vazia (60 ms): `01-fila-vazia.png`
3. ok: Mensagem de número desconhecido entra na fila sem recarregar (102 ms): `02-mensagem-na-fila.png`
4. ok: Reentrega da mesma mensagem não gera efeito (123 ms)
5. ok: Segunda mensagem entra no mesmo chamado, sem abrir outro (186 ms): `03-mesmo-chamado.png`
6. ok: Atendente assume pela fila e cai no chamado (177 ms): `04-conversa-assumida.png`
7. ok: Colega com a tela desatualizada perde a disputa e é avisada (99 ms): `05-disputa-perdida.png`
8. ok: Duas pessoas assumindo ao mesmo tempo: só uma consegue (289 ms)
9. ok: Em Meus chamados o chamado está com o responsável, fora da fila (112 ms): `06-meus-chamados.png`
10. ok: Atendente assume outro chamado pela fila, sem chamado aberto (220 ms): `07-assumido-pela-fila.png`
11. ok: Outro setor não vê a fila nem abre o chamado (871 ms): `08-outro-setor-nao-ve.png`
12. ok: Estado final no banco (592 ms)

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
  "protocol": "2027-000004",
  "status": "in_progress",
  "assignee": "Atendente1 977746323",
  "has_assigned_at": true
}
```

Auditoria do chamado:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 977746323"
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

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:36:22.397Z, duração 4 s.

#### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (413 ms)
2. ok: Sem assumir, não há como responder (371 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (150 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (234 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (135 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (355 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (48 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (147 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (231 ms)
10. ok: Pela API, quem não é responsável também é recusado (241 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (328 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (456 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (195 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (105 ms)

#### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 10,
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
    "body": "*Atendente1 982398926:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 982398926:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 982398926:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 982398926:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
