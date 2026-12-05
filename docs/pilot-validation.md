# Validação do piloto

Acompanha a [T79](https://github.com/gcaspp-labs/xet/issues/79), antiga T34. Cruza cada critério de validação da `spec.md` com os testes automatizados e com o que ainda precisa do servidor e do número real da Contabilidade.

A T79 só termina quando a última coluna da matriz estiver toda como **Atendido**. Até lá, a issue fica aberta, com o rótulo `in-progress`.

## Situação

- **Testes automatizados:** todos os critérios têm cobertura, com o WhatsApp simulado pelo adaptador falso.
- **Imagens e Compose:** testados na máquina de desenvolvimento, em 2026-11-02 com HTTPS local do Caddy e em 2026-11-04 no caminho do túnel, sem token real. Ver "Teste da implantação".
- **Publicação:** Cloudflare Tunnel e Access em `https://atendimento.gcaspp.com.br`, sem porta aberta no servidor. O código está pronto; a configuração na Cloudflare, no Registro.br e no servidor ainda não foi feita. Ver "Roteiro de implantação".
- **Servidor:** servidor da empresa, ainda não preparado.
- **Número real:** nenhum critério foi validado de ponta a ponta com o número da Contabilidade.

## Matriz dos critérios

Legenda da última coluna: **Automatizado** tem teste passando e falta conferir no servidor; **Pendente** depende do número real para valer como validado, porque a parte do WhatsApp não é coberta pelo adaptador falso.

| # | Critério | Integração | Ponta a ponta | Com o número real | Situação |
| --- | --- | --- | --- | --- | --- |
| 1 | Conectar o número do setor piloto e receber mensagens no painel | `TestReceiveFromUnknownNumberOpensQueuedTicket` | `connection.spec`, `panel.spec` | Ler o QR code; mensagem chega sem recarregar | Pendente |
| 2 | Apenas um atendente assume em ações simultâneas | `TestOnlyOneAgentAssignsConcurrently` | `panel.spec` | Não depende | Automatizado |
| 3 | Mesmo atendente conduz vários chamados sem limite | `TestSameAgentHoldsManyTicketsWithoutLimit` | `panel.spec` | Não depende | Automatizado |
| 4 | Impedir respostas de quem não é responsável | `TestOnlyTheAssigneeReplies` | `conversation.spec` | Não depende | Automatizado |
| 5 | Visualização restrita ao setor; administrador vê todos | `TestSectorListIsLimitedToOwnSector`, `TestEventsReachOnlyTheSectorUsers` | `panel.spec`, `directory.spec` | Não depende | Automatizado |
| 6 | Buscar contatos, iniciar conversas e direcionar a chamados abertos | `TestDirectorySearch`, `TestStartConversationDirectsToTheOpenTicket` | `start-conversation.spec` | Primeira mensagem chega ao celular | Pendente |
| 7 | Número desconhecido exige vínculo cadastral antes do encerramento | `TestUnknownNumberMustBeRegisteredBeforeClosing` | `closing.spec` | Não depende | Automatizado |
| 8 | Formulário ao finalizar e registro persistido | `TestCloseRecordsTheClosingForm` | `closing.spec` | Não depende | Automatizado |
| 9 | Vários módulos do setor e correção de horários com auditoria | `TestCorrectionRecordsAuthorReasonAndChanges` | `closing.spec`, `correction.spec` | Não depende | Automatizado |
| 10 | Transferir entre atendentes preservando o histórico | `TestTransferMovesTheReplyToTheNewAssignee` | `transfer.spec` | Não depende | Automatizado |
| 11 | Transferência entre setores com número de destino, chamados relacionados e resolução da origem | `TestSectorTransferWithoutFormClosesOriginAndQueuesLinkedTicket` | `transfer-sector.spec` | Precisa de um segundo número: a primeira mensagem do destino chega pelo número dele | Pendente |
| 12 | Novo chamado quando há mensagem após o encerramento | `TestMessageAfterClosingByTheFormOpensNewTicket` | Sem teste próprio | Não depende | Automatizado |
| 13 | Corrigir encerrados com motivo e auditoria, só responsável e supervisores | `TestOnlyWhoClosedAndSupervisionCorrect`, `TestCorrectionWithoutReasonIsRefused` | `correction.spec` | Não depende | Automatizado |
| 14 | Ignorar grupos e registrar mensagens enviadas pelo celular | `TestGroupMessagesAreIgnored`, `TestMessagesSentFromThePhone` | Sem teste próprio | Mensagem em grupo não aparece; resposta pelo celular aparece no chamado | Pendente |
| 15 | Mensagens fora do expediente sem resposta automática | `TestMessageOutsideOfficeHoursGetsNoAutomaticReply` | Sem teste próprio | Não depende | Automatizado |
| 16 | Receber e ouvir áudios, enviar áudio gravado, ver imagens e vídeos | `TestMediaIsSavedOnArrival`, `TestRecordedAudioGoesAsVoiceMessage` | `media.spec` | Gravação no servidor com HTTPS; voz chega ao celular com a duração certa; mídias do celular abrem no painel | Pendente |
| 17 | Alertar supervisores na desconexão e reconectar por QR code | `TestDisconnectionReachesSupervisors`, `TestConnectionSurvivesRestart` | `connection.spec` | Ver "Teste de reconexão" | Pendente |
| 18 | Assumir abre o chamado; encerrar volta a Chamados e o atendimento entra no histórico de Atendimentos | `TestClosedTicketsListWhatTheSectorClosed` | `atendimentos.spec`, `closing.spec` | Não depende | Automatizado |
| 19 | Cancelar spam sem cadastrar o contato, com motivo e auditoria | `TestCancelFromTheQueueWithoutAssigning`, `TestCancelRequiresReason` | `closing.spec` | Não depende | Automatizado |
| 20 | Devolver chamado em atendimento à fila | `TestReturnToQueueAndSomeoneElseAssigns` | `return.spec` | Não depende | Automatizado |
| 21 | Arquivo acima do limite vira aviso, sem perder a mensagem | `TestUnavailableMediaBecomesNotice` | `media.spec` | Enviar arquivo acima de 100 MB | Pendente |
| 22 | Telefone do setor pelo QR code e recusa de número de outro setor | `TestPhoneFollowsTheConnection` | `connection.spec` | Telefone preenchido; celular mostra "Central de Atendimento"; recusa precisa de um segundo setor | Pendente |
| 23 | Desvincular pela tela e conectar de novo por QR code | `TestDisconnectFromTheScreen` | `connection.spec` | Aparelho some do celular; novo QR funciona | Pendente |
| 24 | Importar contatos do número sem duplicar | `TestImportContacts`, `TestImportKeepsExistingContact` | `directory.spec` | `SavedContacts` do Whatsmeow nunca foi executado com número real | Pendente |

## Teste da implantação

### Caminho do túnel, sem token real (2026-11-04)

Executado com `deploy/compose.yml`, num projeto isolado, com `SITE_ADDRESS=:80`, `COOKIE_SECURE=true` e um token falso. Os logins partiram de um contêiner na rede do Compose, direto para `http://web:80`, simulando o `cloudflared`.

| Verificação | Resultado |
| --- | --- |
| `make up` com `CLOUDFLARE_TUNNEL_TOKEN` vazio ou ausente termina com erro e não cria contêiner | OK |
| Nenhum serviço publica porta no servidor, inclusive `web` | OK |
| `/health` responde 200 pelo Caddy, em HTTP, na rede interna | OK |
| `cloudflared` sobe com a imagem fixada e recusa o token falso (`Provided Tunnel token is not valid`) | OK |
| Login errado com `CF-Connecting-IP: 203.0.113.10`, duas vezes: `login_attempts` grava esse IP com 2 falhas | OK |
| Login errado com outro valor (`198.51.100.20`): conta separado, com 1 falha | OK |
| IPv6 em `CF-Connecting-IP` (`2001:db8::7`): gravado como enviado | OK |
| `X-Forwarded-For` forjado (`192.0.2.99`) junto de `CF-Connecting-IP: 192.0.2.30`: só o segundo é gravado | OK |

### Verificação manual no servidor, a fazer na T79

| Verificação | Resultado |
| --- | --- |
| Login em `https://atendimento.gcaspp.com.br` | Pendente |
| Cookie de sessão sai com `Secure` | Pendente |
| WebSocket pelo túnel: mensagem nova aparece sem recarregar a página | Pendente |
| Envio de arquivo de 16 MB | Pendente |
| Acesso de casa pede o código por e-mail; e-mail fora da equipe não recebe acesso | Pendente |
| Acesso do escritório entra sem o código | Pendente |
| Limite de login: `login_attempts` grava o IP real de quem acessou, não o do `cloudflared` | Pendente |
| Comportamento do WebSocket ao expirar a sessão do Access: anotar aqui o que acontece | Pendente |

### Com HTTPS local do Caddy (2026-11-02)

Executado com `deploy/compose.yml`, num projeto isolado, com `SITE_ADDRESS=localhost`, `COOKIE_SECURE=true` e as portas 80 e 443 publicadas, que o Compose não publica mais.

| Verificação | Resultado |
| --- | --- |
| Imagens de backend e interface são construídas; migrações rodam ao subir | OK |
| HTTP redireciona para HTTPS; interface abre em rota interna por HTTP/2 | OK |
| `/health` responde 200 pelo proxy | OK |
| Rotas `/api/test/*` do adaptador falso respondem 404 | OK |
| `create-admin` lê a senha da entrada padrão; login funciona | OK |
| Cookie de sessão sai com `HttpOnly`, `Secure` e `SameSite=Lax` | OK |
| WebSocket pelo proxy: 101 com sessão, 401 sem sessão | OK |
| Banco e backend sem porta publicada no servidor | OK |
| Volume de mídia gravável pelo usuário `app`; ffmpeg com libopus na imagem | OK |
| Sessão e certificado permanecem depois de `restart` e de `down` seguido de `up` | OK |
| Whatsmeow real abre conexão a partir do contêiner e devolve QR code em PNG (sem leitura) | OK |

Fora destes testes: certificado público real, sinal de internet instável e carga.

## Roteiro de implantação

### Cloudflare e Registro.br

1. Criar a conta da Cloudflare com dois fatores e adicionar `gcaspp.com.br`, no plano gratuito. Esse plano exige mover o DNS do domínio inteiro para a Cloudflare.
2. **Lembrete:** antes de trocar os nameservers, conferir no painel da Cloudflare os registros de e-mail abaixo. Se faltar algum, o e-mail da empresa para de funcionar depois da troca. Valores conferidos no DNS público em 2026-11-02 e de novo em 2026-11-04:
   - MX `1 aspmx.l.google.com`
   - MX `5 alt1.aspmx.l.google.com`
   - MX `5 alt2.aspmx.l.google.com`
   - MX `10 aspmx2.googlemail.com`
   - MX `10 aspmx3.googlemail.com`
   - TXT `v=spf1 include:_spf.google.com ~all`

   Nameservers atuais: `nsa1` a `nsa6.hostnet.com.br`. O site atual não está em uso (responde erro 500) e não precisa ser preservado.
3. Trocar os nameservers no Registro.br pelos que a Cloudflare indicar e esperar o painel dela mostrar o domínio como ativo. **Lembrete:** depois da troca, testar enviar e receber e-mail.
4. Criar o túnel, com `atendimento.gcaspp.com.br` apontando para `http://web:80`, sem reescrever o `Host`, porque o WebSocket confere a origem. Guardar o token do túnel para o passo 10. Ele dá acesso ao túnel: não colocar no repositório nem em mensagens.
5. Ativar "Always Use HTTPS" e criar uma regra para não fazer cache de `/api/*`.
6. Criar a aplicação no Cloudflare Access para `atendimento.gcaspp.com.br`, com duas regras: liberar o IP do escritório e, para os demais, código por e-mail só para os e-mails da equipe. Com o IP alterado, o escritório passa a pedir o código, sem ficar sem acesso. Antes, confirmar com o provedor que o IP é fixo e conferir o limite de usuários do plano gratuito.
7. Só usar dados reais depois da avaliação de LGPD (`spec.md`, "Estrutura e implantação"): a Cloudflare vê o tráfego aberto, inclusive conversas e senhas.

### Servidor

8. Instalar Docker com o plugin Compose e clonar o repositório. Não é preciso abrir porta de entrada: o túnel só faz conexão de saída.
9. Copiar `deploy/.env.example` para `deploy/.env`.
10. Em `deploy/.env`, definir `POSTGRES_PASSWORD` só com letras e números e colar o token do passo 4 em `CLOUDFLARE_TUNNEL_TOKEN`. Manter `SITE_ADDRESS=:80` e `COOKIE_SECURE=true`. As quatro chaves do robô do legado (`LEGACY_ROBOT_TOKEN`, `LEGACY_BASE_URL`, `LEGACY_USER` e `LEGACY_PASSWORD`) só são necessárias quando o robô for ligado; deixe-as vazias enquanto ele não for liberado.
11. Subir com `make up` e acompanhar com `make logs`. Sem o token do túnel, o `make up` recusa subir. O túnel deve aparecer como ativo no painel da Cloudflare.
12. **Só quando o robô do legado for liberado:** preencher as quatro chaves do passo 10 (o `LEGACY_ROBOT_TOKEN` é o mesmo valor nos dois lados; o usuário é o do robô no 4R) e ligar o serviço pelo profile `robot`, com `COMPOSE_PROFILES=robot make up` ou
    `docker compose -f deploy/compose.yml --env-file deploy/.env --profile robot up -d --build`. Acompanhar com `docker compose -f deploy/compose.yml --env-file deploy/.env logs -f legacy-robot`. Sem o profile, o robô não sobe e o backend fica sem as rotas `/internal` (avisa na subida, "internal legacy routes are disabled"). Com o profile ligado e alguma chave faltando, só o robô sai com `invalidConfig`; o resto do stack continua no ar. A exceção é `LEGACY_PASSWORD` ausente do `.env` (a linha apagada, não vazia): o Compose então recusa a subida inteira com `environment variable "LEGACY_PASSWORD" required by secret ... is not set`. A senha chega ao robô como Docker secret montado em `/run/secrets/legacy_password`, não pelo ambiente: o `docker inspect` do contêiner não mostra o valor. Depois de trocar a senha no `.env`, recrie o robô (`... --profile robot up -d --force-recreate legacy-robot`), porque o `up -d` sozinho não troca o conteúdo do secret. Para parar com o robô ligado, o profile também entra na descida (`make down` já inclui o `--profile robot`): `COMPOSE_PROFILES=robot make down` ou `docker compose -f deploy/compose.yml --env-file deploy/.env --profile robot down`. Sem ele, o `down` pode deixar o `legacy-robot` rodando e falhar ao remover as redes `robot-internal` e `robot-egress`.
13. Criar o administrador com `make create-admin NAME="Nome" EMAIL=email`.
14. Fazer a "Verificação manual no servidor", em "Teste da implantação". Nela se confirma o que as páginas da Cloudflare não informam, como o suporte a WebSocket.
15. Cadastrar a Contabilidade, o supervisor e os atendentes pela interface.
16. Conectar o número em Conexão, lendo o QR code.
17. Percorrer os critérios **Pendente** da matriz e atualizar a última coluna.

Backup continua sem definição: é a última etapa, junto com a decisão de hospedagem (`spec.md`, "Antes da expansão"). Antes de atender clientes reais, confirmar se o piloto pode rodar sem ele.

## Teste de reconexão

Só pode ser feito no servidor, com o número real conectado. Em cada caso, conferir também que nenhuma mensagem se perdeu nem duplicou.

| Caso | Como provocar | O que precisa acontecer |
| --- | --- | --- |
| Queda de internet | Tirar o servidor da rede por alguns minutos, enviar mensagens do celular do cliente nesse intervalo e religar | Supervisor é avisado se a queda for detectada; ao voltar, a conexão retorna sem QR code e as mensagens do intervalo chegam |
| Reinício do serviço | `docker compose -f deploy/compose.yml --env-file deploy/.env restart backend` | Número volta conectado sem QR code; mensagens `pending` viram `failed`, sem reenvio automático. Após a correção da #266, a volta sem QR code foi confirmada por Laboratório em teste manual com número real (o restante deste caso não foi registrado) |
| Reinício do servidor | Reiniciar a máquina | Contêineres sobem sozinhos; número volta conectado sem QR code |
| Desconexão pelo celular | Remover o aparelho vinculado no celular | Setor fica como "Requer QR code"; supervisor é avisado; novo QR code reconecta |
| Celular desligado | Desligar o celular por alguns minutos e enviar mensagens pelo painel | Conexão continua, porque o aparelho vinculado não depende do celular ligado |

A suspeita anotada no PR da T26 (a conta gravada sem o número do dispositivo, `ToNonAD`, fazendo o reinício cair em `logged_out` e perder o telefone) foi **confirmada e corrigida** na #266 (PR #272, commit `df1a580`). O `session.changed` grava o `external_account_id` sem a parte do dispositivo, mas o armazenamento do whatsmeow guarda o aparelho com o JID completo; a busca era exata, não achava o aparelho e o setor caía em `logged_out`. Agora o adaptador acha o aparelho salvo pelo número. Com dois ou mais aparelhos do mesmo número, ele não escolhe nenhum: o setor fica deslogado (pede QR code) e o erro vai ao log. Laboratório confirmou a correção em teste manual com número real, depois da #266.

Setores que já foram desvinculados por deploys anteriores precisam parear por QR code mais uma vez; depois disso, sobrevivem aos próximos deploys.

## Conferências manuais somadas das tasks anteriores

O "Pronto quando" destas tasks depende do número real, e os testes foram adiados para serem feitos juntos.

- **T06:** reiniciar e ver o número voltar sem QR code; desvincular pelo celular e ver "Requer QR code".
- **T08:** mensagem real chega ao painel sem recarregar; o QR code troca sozinho a cada 20 segundos, aproximadamente.
- **T09:** responder texto, imagem e PDF; status "Entregue" e "Lida" pelos recibos; desconectar, enviar (vira "Falhou"), reconectar e reenviar sem duplicar no celular.
- **T10:** gravar áudio e ver chegar como mensagem de voz; receber áudio, imagem e vídeo do celular.
- **T15:** com um segundo número, transferir da Contabilidade e ver a primeira mensagem do destino chegar pelo número dele.
- **T24:** enviar arquivo acima de 100 MB e ver o aviso com a legenda ou o nome do arquivo.
- **T26:** QR code mostra "Central de Atendimento" no celular; telefone preenchido; "Desvincular número" remove o aparelho; recusa de número ligado a outro setor.
- **T29:** agenda só com nomes salvos e telefone, inclusive por LID; importar selecionados e todos, com e sem órgão; repetir sem duplicar.
- **#198:** pela API (a tela vem na #200), reagir a uma mensagem recebida do cliente e a uma enviada pelo setor (pelo painel e pelo celular): a reação aparece no celular do cliente, sem apelido, na mensagem certa; trocar o emoji substitui no celular; repetir o mesmo emoji remove; a reação feita no celular do setor é substituída pela do painel; com o número desconectado, a API avisa e nada muda.
- **#201:** pela API (a tela vem depois), conferir em `GET /api/tickets/{id}/messages` a citação de respostas feitas no celular do cliente: citando uma mensagem do chamado, recebida e enviada pelo setor (fica ligada, com o trecho); citando uma mensagem de antes do XET ou de um chamado já encerrado (sem ligação, com o trecho do WhatsApp); citando áudio, imagem, vídeo e PDF (tipo e legenda ou nome do arquivo, sem a mídia); e uma resposta citada feita no celular do setor. Conferir também a citação vinda de chat por LID e de mensagem temporária ou de visualização única, que o WhatsApp pode embrulhar e chegar como `unsupported` no trecho.
- **#202:** pela API (a tela vem depois), enviar com `quotedMessageId` um texto, uma imagem com legenda, um PDF e um áudio gravado citando: uma mensagem de texto do cliente, uma mensagem enviada pelo setor, um áudio, uma imagem e um PDF. No celular do cliente, cada resposta aparece com a bolha da citação na mensagem certa (com o trecho: texto, legenda ou nome do arquivo), o texto e a legenda com o apelido, e o áudio como mensagem de voz sem apelido. Desconectar, enviar citando (vira "Falhou"), reconectar e reenviar: chega uma vez só, com a mesma citação. Conferir também num chat por LID (se a bolha aparece citando a mensagem do cliente).
- **#302:** editar texto e legenda pelo painel e pelo celular do setor, e excluir para todos pelo painel e pelo celular, seguindo o roteiro de edição e exclusão abaixo.

## Roteiro manual: reação e citação com o WhatsApp real

Acompanha a spec [#196](https://github.com/gcaspp-labs/xet/issues/196) (tarefa [#204](https://github.com/gcaspp-labs/xet/issues/204)). Só o aparelho real prova o formato que o adaptador falso simula, por isso estes itens são **manuais**: não entram no CI e não bloqueiam o merge de nenhuma tarefa. A execução e o registro do resultado são da pessoa, depois que as tarefas da spec entrarem.

**Antes de começar**

- Use só um **número de teste** ligado ao setor de teste, e outro celular de teste fazendo o papel do cliente. Nunca um número, contato ou órgão reais: o repositório é público, e o que for registrado aqui também.
- Mensagens e arquivos de teste com texto fictício (por exemplo "Bom dia, teste 1", `contrato-exemplo.pdf`). Não registre capturas com dados reais.
- O chamado de teste precisa estar **aberto e assumido** por quem vai reagir e citar. Quem não é o responsável só enxerga reações e citações, sem poder criar.
- Registre em cada linha a **data**, a **versão** (commit ou tag do XET em teste) e o **resultado** (OK, Falhou, com uma frase do que apareceu). Linhas não executadas ficam como **Pendente**.

### Reação do cliente (celular de teste → painel)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| R1 | No celular do cliente, reagir com 👍 a uma mensagem enviada pelo setor | A reação aparece embaixo da mensagem certa no painel, sem recarregar a página e sem o aviso "tipo de mensagem não suportado" | Pendente |
| R2 | No celular do cliente, reagir com ❤️ a uma mensagem que o próprio cliente mandou | A reação aparece embaixo dessa mensagem no painel | Pendente |
| R3 | Trocar o emoji da reação do cliente (por exemplo de 👍 para 😂) | O emoji novo substitui o anterior; não ficam dois | Pendente |
| R4 | Remover a reação no celular do cliente | A reação some do painel | Pendente |
| R5 | Recarregar a página e abrir o chamado de novo | As reações que sobraram continuam embaixo das mensagens | Pendente |
| R6 | Encerrar o chamado e, depois, reagir no celular do cliente a uma mensagem dele | A reação não aparece, nenhum chamado novo é aberto e o chamado encerrado não muda. **Depois deste item, crie e assuma outro chamado de teste antes de seguir para S1**, porque os próximos pedem um chamado aberto e assumido | Pendente |

### Reação do setor (painel → celular do cliente)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| S1 | No painel, reagir a uma mensagem do cliente com um dos 6 emojis rápidos (👍 ❤️ 😂 😮 😢 🙏) | O celular do cliente mostra a reação na mensagem certa, **sem apelido**, como qualquer reação | Pendente |
| S2 | Reagir a uma mensagem enviada pelo setor | A reação aparece no celular do cliente, na mensagem certa | Pendente |
| S3 | Reagir com um emoji fora dos 6, escolhido pelo "+" | O celular do cliente mostra esse emoji | Pendente |
| S4 | Trocar a reação escolhendo outro emoji | No celular, o emoji novo substitui o anterior | Pendente |
| S5 | Tocar de novo no mesmo emoji | A reação some do painel e do celular do cliente | Pendente |
| S6 | No painel, conferir quem reagiu por último | O painel mostra quem do setor reagiu, já que o cliente não vê o apelido | Pendente |
| S7 | No celular do setor (o aparelho do número de teste), reagir a uma mensagem | O painel mostra a reação como feita "pelo celular" | Pendente |
| S8 | Com uma mensagem ainda enviando ou que falhou, procurar o botão de reagir | A reação não é oferecida nessa mensagem | Pendente |
| S9 | Desconectar o número, reagir no painel e reconectar | Aparece o aviso de erro, a reação é desfeita na tela e nada chega ao celular do cliente | Pendente |

### Citação recebida (celular de teste → painel)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| C1 | No celular do cliente, responder citando uma mensagem de texto do setor | O painel mostra a citação acima da resposta, com o trecho certo | Pendente |
| C2 | Responder citando uma mensagem de texto do próprio cliente | O painel mostra a citação, ligada à mensagem do chamado | Pendente |
| C3 | Responder citando um áudio | A citação mostra o tipo e o nome (por exemplo "🎤 Áudio"), sem a mídia | Pendente |
| C4 | Responder citando uma imagem (com e sem legenda) | A citação mostra o tipo e a legenda, sem a imagem | Pendente |
| C5 | Responder citando um arquivo (`contrato-exemplo.pdf`) | A citação mostra "📎 contrato-exemplo.pdf" | Pendente |
| C6 | Responder citando uma mensagem antiga, de antes do XET ou de outro chamado, que o XET não tem | O painel mostra a citação com o trecho que vem do WhatsApp | Pendente |
| C7 | Recarregar a página e abrir o chamado de novo | Todas as citações continuam acima das mensagens | Pendente |

### Citação enviada (painel → celular do cliente)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| Q1 | No painel, responder citando uma mensagem de texto do cliente | O celular mostra a resposta com a bolha da citação na mensagem certa, e o apelido no texto | Pendente |
| Q2 | Responder citando uma mensagem enviada pelo setor | O celular mostra a bolha da citação na mensagem certa | Pendente |
| Q3 | Responder citando um arquivo, enviando texto | A citação aparece no celular com o nome do arquivo | Pendente |
| Q4 | Responder citando um áudio | A citação aparece com o tipo "Áudio" | Pendente |
| Q5 | Enviar um arquivo com legenda citando uma mensagem | O arquivo chega com a citação, e a legenda leva o apelido | Pendente |
| Q6 | Gravar um áudio citando uma mensagem | O áudio chega como mensagem de voz, sem apelido, com a citação | Pendente |
| Q7 | Desconectar o número, enviar a resposta citada (vira "Falhou"), reconectar e usar "Reenviar" | Chega uma vez só ao celular, com a mesma citação | Pendente |
| Q8 | Começar uma citação e cancelá-la antes de enviar | A mensagem sai sem citação | Pendente |

### Seletor de emojis

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| E1 | No campo de mensagem, colocar o cursor no meio do texto, inserir um emoji pelo seletor e enviar | O emoji entra na posição do cursor e chega igual ao celular do cliente, depois do apelido | Pendente |
| E2 | Receber no painel uma mensagem do cliente com emojis | Os emojis aparecem corretamente no painel | Pendente |

## Roteiro manual: cartão de contato com o WhatsApp real

Acompanha a spec [#312](https://github.com/gcaspp-labs/xet/issues/312) (envio na tarefa [#324](https://github.com/gcaspp-labs/xet/issues/324), recepção na [#323](https://github.com/gcaspp-labs/xet/issues/323)). Só o aparelho real prova o vCard que o adaptador falso simula, por isso estes itens são **manuais**: não entram no CI e não bloqueiam o merge de nenhuma tarefa. A tela de envio ("Contato" no menu do anexo) vem nas tarefas seguintes da spec; até lá, os itens de envio só podem ser feitos pela API (`POST /api/tickets/{id}/messages/contact`, com `clientRequestId`, `contactId` e, se quiser, `quotedMessageId`), por isso o mais simples é executá-los depois que a tela entrar.

**Antes de começar**

- As mesmas regras do roteiro de reação e citação: só **número de teste** no setor de teste e outro celular de teste no papel do cliente; nenhum contato, telefone ou órgão reais (o repositório é público).
- Cadastre no XET um contato fictício **com telefone de um celular de teste que tenha WhatsApp** (por exemplo "Contato Teste", órgão "Prefeitura Teste" em algum município) e outro com um telefone fixo fictício, sem WhatsApp.
- O chamado de teste precisa estar **aberto e assumido** por quem vai enviar.
- Registre em cada linha a **data**, a **versão** (commit ou tag do XET em teste) e o **resultado** (OK, Falhou, com uma frase do que apareceu). Linhas não executadas ficam como **Pendente**.

### Cartão enviado (painel → celular do cliente)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| K1 | Enviar o contato cadastrado com WhatsApp | O celular do cliente recebe um cartão de contato (não um texto), com o nome do cadastro, sem apelido de quem enviou | Pendente |
| K2 | No celular do cliente, abrir o cartão | Aparecem o nome, o telefone e o órgão com o município ("Prefeitura Teste — Município") | Pendente |
| K3 | Tocar em "Conversar" (ou "Mensagem") no cartão | Abre a conversa do WhatsApp com o celular do contato enviado, inclusive se o número tiver o nono dígito | Pendente |
| K4 | Tocar em "Salvar contato" | O celular salva o contato com nome, telefone e órgão | Pendente |
| K5 | Enviar o contato com telefone sem WhatsApp | O cartão chega; no celular ele não oferece conversar pelo WhatsApp (oferece convidar ou salvar) | Pendente |
| K6 | Desconectar o número, enviar o cartão (fica "Falhou"), reconectar e usar "Reenviar" | Chega um cartão só ao celular | Pendente |
| K7 | Mudar o nome do contato no cadastro depois de enviar e recarregar o chamado | O cartão já enviado continua com o nome de antes | Pendente |

### Cartão recebido (celular do cliente → painel)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| K8 | No celular do cliente, compartilhar um contato da agenda | O painel mostra a mensagem como contato, com nome, telefone e órgão (se houver), sem o aviso "tipo de mensagem não suportado" | Pendente |
| K9 | Compartilhar três contatos de uma vez | O painel mostra os três cartões, na ordem em que foram escolhidos | Pendente |
| K10 | Compartilhar um contato com dois telefones | O cartão no painel mostra os dois telefones | Pendente |

### Citação de cartão, nos dois sentidos

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| K11 | No celular do cliente, responder citando o cartão que o setor enviou | O painel mostra a citação com o nome do contato do cartão | Pendente |
| K12 | No painel, responder com texto citando um cartão recebido | O celular mostra a bolha da citação no cartão certo, com o nome | Pendente |
| K13 | No painel, enviar um cartão como resposta citando uma mensagem do cliente | O cartão chega ao celular com a bolha da citação na mensagem certa | Pendente |
| K14 | No painel, excluir para todos um cartão enviado | O cartão some do celular do cliente | Pendente |

## Roteiro manual: edição e exclusão com o WhatsApp real

Acompanha a spec [#374](https://github.com/gcaspp-labs/xet/issues/374) (tarefa [#453](https://github.com/gcaspp-labs/xet/issues/453)); a pendência com o número real vem da [#302](https://github.com/gcaspp-labs/xet/issues/302). Só o aparelho real prova o que o WhatsApp faz com a edição e a exclusão, por isso estes itens são **manuais**: não entram no CI e não bloqueiam o merge de nenhuma tarefa. A execução e o registro do resultado são da pessoa, depois que as tarefas da spec entrarem.

**Antes de começar**

- As mesmas regras do roteiro de reação e citação: só **número de teste** no setor de teste e outro celular de teste no papel do cliente; nenhum contato, telefone ou órgão reais (o repositório é público).
- O chamado de teste precisa estar **aberto e assumido** por quem vai editar e excluir.
- Para cada item, envie antes uma mensagem nova pelo painel, porque o prazo de edição é de 15 minutos contados do envio original.
- Registre em cada linha a **data**, a **versão** (commit ou tag do XET em teste) e o **resultado** (OK, Falhou, com uma frase do que apareceu). Linhas não executadas ficam como **Pendente**.

### Edição pelo painel (painel → celular do cliente)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| M1 | No menu ⋯ de uma mensagem de texto enviada pelo painel, escolher Editar, trocar o texto e confirmar | O celular do cliente mostra o texto novo na **mesma** mensagem, sem uma mensagem nova, e o apelido de quem enviou continua | Pendente |
| M2 | Editar a legenda de uma imagem, de um vídeo e de um PDF enviados pelo painel | O celular mostra a legenda nova no mesmo arquivo, sem reenviar o arquivo | Pendente |
| M3 | Editar duas vezes seguidas a mesma mensagem | O celular fica com a última edição; no painel, "Ver versões" lista a original e as duas edições, em ordem, e só a última leva "Atual" | Pendente |
| M4 | Recarregar o painel depois de editar | A mensagem continua com o texto novo, e "Ver versões" continua mostrando a original | Pendente |
| M5 | Deixar o campo de edição vazio num texto e confirmar | A edição é recusada com o aviso "Escreva a mensagem.", e a mensagem fica como estava (a legenda de um anexo pode ficar vazia) | Pendente |
| M6 | Tentar editar um áudio e um cartão de contato | O menu não oferece editar e explica o motivo ("Áudio não pode ser editado.", "Contato não pode ser editado.") | Pendente |

### Edição pelo celular do setor (celular → painel)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| M7 | No celular do setor, editar um texto enviado pelo painel | O painel mostra o texto novo na mesma mensagem, com a alteração registrada como feita pelo celular do setor | Pendente |
| M8 | No celular do setor, editar a legenda de uma imagem enviada pelo painel | O painel mostra a legenda nova, sem reenviar a imagem | Pendente |

### Edição pelo celular do cliente (celular → painel)

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| M18 | No celular do cliente, editar uma mensagem de texto que ele enviou | O painel mostra o texto novo na mesma mensagem, com a marca de editada, e nenhuma mensagem "não suportada" aparece | Pendente |
| M19 | No celular do cliente, editar a legenda de uma imagem que ele enviou | O painel mostra a legenda nova na mesma imagem, com a marca de editada, e nenhuma mensagem "não suportada" aparece | Pendente |
| M20 | Editar no celular do cliente uma mensagem de antes da conexão do número no sistema | O painel não cria mensagem nova; o sistema só registra no log que não conseguiu descriptografar a edição | Pendente |

### Exclusão

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| M9 | No painel, excluir uma mensagem para todos | A mensagem some do celular do cliente; no painel ela fica marcada como excluída, e Atendimentos guarda o conteúdo | Pendente |
| M10 | No painel, excluir uma mensagem para mim | A mensagem some do painel de todo o setor, continua no celular do cliente, e Atendimentos guarda o conteúdo | Pendente |
| M11 | No celular do setor, excluir para todos uma mensagem enviada pelo painel | O painel marca a mensagem como excluída para todos, com a exclusão registrada como feita pelo celular do setor | Pendente |
| M12 | No painel, excluir para mim uma mensagem e, depois, no celular do setor, excluir para todos a mesma mensagem | Aparecem duas exclusões, em ordem, cada uma com o seu horário e quem fez; o alcance final é "para todos" | Pendente |
| M13 | Conferir em Atendimentos uma mensagem editada e depois excluída | "Ver versões e exclusão" mostra a original, as edições e a exclusão, em ordem | Pendente |

### Recusas e limites

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| M14 | Passados 15 minutos do envio, tentar editar | O menu não oferece editar e explica o prazo encerrado; pela API, a recusa vem com o mesmo motivo e a mensagem não muda | Pendente |
| M15 | Passados os dois dias do WhatsApp, tentar excluir para todos | A opção fica indisponível, e "Excluir para mim" continua valendo | Pendente |
| M16 | Desconectar o número, editar pelo painel e reconectar | A edição não é dada como feita: aparece o aviso de que não deu para confirmar, e a mensagem fica como estava; se o WhatsApp aplicar depois, o eco corrige a mensagem | Pendente |
| M17 | Abrir o menu ⋯ de uma mensagem enviada pelo celular do setor | O menu não oferece as ações, porque a mensagem não foi enviada pelo XET | Pendente |

## Roteiro manual: instalar como app

Acompanha a spec [#510](https://github.com/gcaspp-labs/xet/issues/510) (tickets [#512](https://github.com/gcaspp-labs/xet/issues/512) e [#513](https://github.com/gcaspp-labs/xet/issues/513)). Depende do sistema publicado em `https://atendimento.gcaspp.com.br`, passando pelo Cloudflare Access; o manifest e o service worker são provados pelos testes, mas a instalação e a janela própria só o navegador de verdade mostra.

> Em 29/11/2026 a entrega da spec foi aceita sem esta conferência manual (issue [#518](https://github.com/gcaspp-labs/xet/issues/518), fechada): o sistema ainda não está publicado, e a instalação e o contador do ícone não foram testados à mão. Uma falha futura de atualização ou de exibição do contador será aberta como `bug` ou `chore`.

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| I1 | No Chrome do computador, abrir o sistema pelo Access e usar "Instalar app" | O app abre em janela própria, com o nome "Central de Atendimento" e o ícone do design system na barra de tarefas | Pendente |
| I2 | No Edge do computador, repetir a instalação | Mesma janela própria, nome e ícone | Pendente |
| I3 | No Chrome de um celular Android, usar "Adicionar à tela inicial" | O app aparece na tela inicial com o nome e o ícone (o maskable, sem borda cortada) e abre em tela cheia | Pendente |
| I4 | No Safari de um iPhone, usar "Adicionar à Tela de Início" | O app aparece com o `apple-touch-icon` e abre em tela cheia | Pendente |
| I5 | Abrir o app instalado, entrar pelo Access e pelo login, e usar o sistema | Login, Access e navegação iguais aos da aba | Pendente |
| I6 | Depois de um deploy, abrir o app instalado | A versão nova aparece sem reinstalar e sem limpar nada | Pendente |
| I7 | Com o app instalado, desligar a internet e abrir | O navegador mostra a mensagem dele de sem conexão; nenhuma tela nem dado antigo aparece | Pendente |
| I8 | Numa aba comum, sem instalar, abrir e usar o sistema | Tudo como antes, sem botão "Instalar" dentro do sistema | Pendente |
| I9 | No app instalado no Chrome do computador, receber um chamado na fila e uma mensagem num chamado do responsável | O ícone mostra o mesmo número do título da aba: a fila mais as não lidas | Pendente |
| I10 | Assumir e encerrar os chamados até a fila esvaziar e não sobrar não lida | O número some do ícone, nunca aparece "0" | Pendente |
| I11 | Fechar a janela do app | O ícone fica limpo, sem número | Pendente |
| I12 | Entrar como administrador, com um número desconectado | O ícone mostra só o número desconectado, sem contador de chamados | Pendente |

## Roteiro manual: robô de lançamento no legado 4R

Acompanha a spec [#410](https://github.com/gcaspp-labs/xet/issues/410) e a tarefa
[#411](https://github.com/gcaspp-labs/xet/issues/411). O robô mexe na **base real**
do legado e não existe ambiente de teste da 4R, por isso este roteiro é **manual**:
não entra no CI nem no `npm test`, e só o Laboratório o executa. São poucos
atendimentos, conferidos no legado e **cancelados lá** depois.

**Antes de começar**

- Use o usuário próprio do robô, guardado no Cofre, e as variáveis `LEGACY_BASE_URL`,
  `LEGACY_USER` e `LEGACY_PASSWORD` no ambiente de quem executa. Nenhuma delas é
  registrada aqui. No servidor o robô roda no contêiner `legacy-robot`, ligado pelo
  profile `robot` do Compose (passo 12 do "Roteiro de implantação"); os itens com
  `npm run` abaixo são para a máquina de desenvolvimento, com as mesmas variáveis.
- O mapa da tela e a caminhada automática (`npm run walk`, em `robot/`) foram feitos
  em 02/12/2026 com o usuário do robô: login, aviso, menu e "Inserir" funcionaram e a
  estrutura do Cadastro ficou em `robot/.map/` (fora do git). Ver
  [`research/legacy-4r-screen.md`](research/legacy-4r-screen.md).
- Monte `robot/.pilot/launch-1.json` (e os demais) com valores que o legado aceita:
  contato, cliente, setor, usuário e sistema reais, e a Solicitação começando com
  **TESTE** e terminando na linha `Protocolo XET: <protocolo do teste>`. O arquivo
  fica fora do git; nada dele é copiado para cá.
- Registre em cada linha a **data**, a **versão** (commit do XET em teste) e o
  **resultado** (OK, Falhou, com uma frase do que apareceu). Nomes de atendente,
  códigos de cliente, o endereço e o número do legado **não** entram neste arquivo:
  para o número, registre só que ele foi devolvido e confere com o legado.

### Achados do mapa que mudam o combinado

| Item | O que a tela real mostrou | Situação |
| --- | --- | --- |
| Concluído (data e hora) | O campo vem `disabled` mesmo com Status = Concluído; não há como preencher pela tela (clique, duplo clique e `change` do Status não habilitam) | **Decidido em 02/12/2026**: o próprio 4R preenche o campo ao confirmar. O robô não preenche e registra no log; o Fim do chamado do XET não chega nessa coluna |
| Confirmação | Botão `Confirmar` sem id no rodapé. Ele **não** devolve o número num aviso: o legado grava, preenche o "Concluído" sozinho e volta para a lista de Atendimentos Cadastrados | Implementado: o robô espera a lista e lê o número na linha do protocolo |
| Filtro da lista | A lista abre filtrada por **Status = PENDENTE**, então um lançamento concluído não aparece nela | Implementado: o `find`/confirmação limpa o filtro antes de procurar |
| Listas de Usuário e Sistema | **Mudam com o Setor** — mas só depois de a tela recarregar. A recarga acontece ao escolher o Cliente pela lupa; trocar só o Setor não recarrega | Implementado: o robô escolhe Setor → Cliente pela lupa → Usuário → Sistema |
| Inserir | Não é o "+" e sim `input#INSERT` com `title="Inserir"` | Implementado |
| Cliente | O campo recebe a **CHAVE** do cliente, que só aparece na lupa (`PROMPT`); a lupa abre `promptcliente.aspx` com RAZÃO SOCIAL / MUNICIPIO / CHAVE / EMPRESA, filtrada pela Empresa | Mapa atualizado; o piloto usa a CHAVE de um cliente escolhido pelo Laboratório |
| Procura por protocolo | O filtro **SOLICITAÇÃO** da lista, disparado com Enter, busca por trecho | Implementado e conferido com protocolo inexistente (`null`) |

### Conferência das listas da tela

Conferência refeita em 02/12/2026 com a **cascata** ligada: escolhendo o Setor e
depois o Cliente pela lupa (o que recarrega a tela), as listas de **Usuário** e
**Sistema** passam a ser as do setor escolhido. Só as quantidades ficam aqui.

| Lista | XET (ativos) | Tela do legado | Resultado por nome |
| --- | --- | --- | --- |
| Usuário | 14 atendentes em 5 setores + 2 admins | Cascata por setor: de 8 a 34 nomes por setor | **13 dos 14 casam** por nome no setor (o legado põe o sufixo da empresa em alguns nomes). Falta 1: o atendente de Contabilidade que não existe na lista do legado. Os 2 admins têm correspondente |
| Setor | 5 | 15 itens | 4 têm o nome igual; Social/GED é um setor no XET e dois itens separados no legado, escolhidos pelo módulo do chamado (decisão do Laboratório) |
| Sistema | 37 módulos | Cascata por setor: de 1 a 25 itens por setor | Nenhum nome de módulo do XET coincide: o valor vem do campo **"Sistema no legado"** de cada módulo (#414/#416), conferido contra a lista do setor |

O robô escolhe pelo de-para do banco (`users.legacy_user`, `sectors.legacy_sector`,
`organizations.legacy_code`). Atendente sem correspondente na lista do legado é o
**Erro "Usuário não encontrado no legado"** (o Laboratório cadastra no 4R e preenche
o de-para); módulo sem "Sistema no legado" é o **Erro "Módulo não configurado"** —
nos dois casos o chamado não é lançado e pode ser reenviado depois.

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| U1 | Conferir a lista **Usuário** de cada setor com os atendentes ativos do XET | Todos os atendentes ativos com conta no legado; anote só a quantidade | **13 de 14 em 02/12/2026**; falta 1 atendente de Contabilidade (de-para `legacy_user`) |
| U2 | Selecionar pelo texto da opção o atendente de um lançamento de teste | O campo aceita a escolha sem digitar senha de atendente em lugar nenhum | **OK em 02/12/2026** no L1 (nome com o sufixo da empresa escolhido pelo nome do XET) |
| S1 | Conferir a lista **Sistema** de cada setor com os módulos ativos do XET | Há um item para cada módulo ativo; anote só a quantidade conferida | **Pendente do de-para** módulo → sistema (#414/#416); as opções existem por setor |
| S2 | Selecionar pelo texto da opção o sistema de um lançamento de teste | O campo aceita a escolha e o valor do de-para casa com a opção | **OK em 02/12/2026** no L1 (sistema do setor escolhido) |

Faltando alguém em **Usuário** ou algum **Sistema**, o chamado para com o erro
combinado, sem lançar, e o Laboratório completa o cadastro/de-para antes do reenvio.

### Lançamentos reais

| # | O que fazer | O que esperar | Data, versão e resultado |
| --- | --- | --- | --- |
| R1 | `npm run find -- --protocol <protocolo nunca lançado>` | Devolve `{"legacyNumber":null}`, sem erro e sem gravar | **OK em 02/12/2026** (protocolo fictício) |
| L1 | `npm run launch -- --data .pilot/launch-1.json` | O atendimento aparece no legado com Status Concluído, Contato, Cliente, Setor, Usuário, Sistema, Solicitação e Solução preenchidos; Concluído (data e hora) preenchido pelo próprio legado; Data pelo legado e Classificação, Menu, Complexidade, Prioridade e Instrução técnica em branco | **OK em 02/12/2026**: gravado com todos os campos, e o "Concluído" veio do legado. O primeiro `launch` devolveu `resultUnknown` porque o número era lido num aviso que não existe; corrigido para ler na lista. Os dois atendimentos de teste (o primeiro e uma repetição para diagnóstico) estão na fila de cancelamento |
| L2 | Repetir L1 com outro módulo/sistema | Segundo atendimento lançado e conferido; nenhum lançamento duplicado | Pendente: depende do de-para módulo → sistema (#414/#416) |
| L3 | Cancelar no legado cada atendimento de teste | Nenhum atendimento de teste fica lançado | **Pendente**: os dois atendimentos de teste do L1 esperam o cancelamento pelo Laboratório |

O número do legado não é registrado aqui: para ele, este roteiro anota só que foi
devolvido. Os nomes das listas, códigos de cliente e o endereço também ficam fora.

Os erros `screenUnknown`, `fieldRefused` (com a mensagem do legado) e `resultUnknown`
não têm como ser provocados com segurança na base real. Eles são provados pelos
testes automatizados com o adaptador falso (`npm test`, em `robot/`), inclusive
login recusado e legado fora do ar. A navegação e a paginação da lupa do Cliente
também rodam contra uma tela falsa local, sem tocar no 4R.

