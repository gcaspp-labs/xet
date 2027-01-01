# Arquitetura técnica — Central de atendimento via WhatsApp

O estado técnico atual do xet e, onde o texto avisa, o desenho alvo da reestruturação do backend. As regras de negócio estão em [features/](features/) e as globais em [spec.md](../spec.md), o modelo de dados em [data-model.md](data-model.md) e as decisões difíceis de reverter, com o motivo, em [adr/](adr/).

## Componentes

| Componente | Tecnologia | Papel |
| --- | --- | --- |
| Backend | Go, serviço único | API HTTP, regras de atendimento, autenticação, WebSocket e conexão com o WhatsApp |
| Conexão WhatsApp | Whatsmeow, módulo isolado no backend | Uma sessão por setor; traduz eventos do WhatsApp para eventos internos |
| Interface | React + TypeScript (SPA) | Painel dos atendentes, supervisores e administradores |
| Banco de dados | PostgreSQL | Dados do atendimento, auditoria e sessões do Whatsmeow |
| Arquivos | Disco local (volume) | Anexos, áudios, imagens e vídeos |
| Transcrição | Serviço Python (`transcriber`) com faster-whisper | Transcreve, sob demanda, os áudios recebidos do WhatsApp; só na rede interna do Compose, sem porta publicada ([ADR 0008](adr/0008-servico-de-transcricao-separado.md)) |
| Robô do legado | Node.js + Playwright (Chromium), pasta `robot/` | Lança pela tela os atendimentos encerrados no Cadastro de Atendimentos da 4R; contêiner próprio (`legacy-robot`), sem porta publicada, numa rede interna compartilhada só com o backend |
| Proxy | Caddy | Entrega da interface e repasse da API, em HTTP dentro do Compose |
| Publicação | Cloudflare Tunnel e Access (`cloudflared`) | HTTPS, conexão só de saída, sem porta aberta no servidor, e controle de acesso antes do login ([ADR 0004](adr/0004-cloudflare-tunnel-access.md)) |
| Implantação | Docker Compose | Mesmo arquivo para servidor local ou VPS |

## Princípios

- **Adaptadores só onde há troca prevista:** a mensageria ([ADR 0001](adr/0001-messaging-adapter-whatsmeow.md)) e o armazenamento de arquivos. A regra está no `AGENTS.md`.
- **Armazenamento de arquivos substituível:** anexos são gravados por uma interface de armazenamento; no piloto, disco local. Pode passar para armazenamento de objetos (S3 ou similar) numa migração para VPS.
- **Mensagens idempotentes:** cada mensagem é gravada com o identificador externo do provedor, evitando duplicidade em reconexões.
- **Mídia baixada na chegada:** anexos recebidos são baixados e salvos imediatamente, pois os links do WhatsApp expiram.
- **Disco local no piloto:** a interface de armazenamento fica em `internal/platform/storage`, com a implementação em disco sob o diretório `STORAGE_DIR` (padrão `data/media`, relativo ao diretório do backend; no Docker Compose, o volume `media-data` em `/data/media`). Cada arquivo recebe uma chave aleatória organizada por ano e mês (`2026/10/<hex>`).
- **Áudio não sai do servidor:** a transcrição roda no serviço `transcriber`, dentro do Compose, sem porta publicada e numa rede `internal: true` compartilhada só com o backend, sem rota para fora; o backend só envia o arquivo por essa rede ([ADR 0008](adr/0008-servico-de-transcricao-separado.md)).

## Monólito modular

O desenho alvo do backend é um serviço Go só, com um banco só, dividido em três camadas por pasta em `backend/internal/`: `platform`, `core` e `features` ([ADR 0007](adr/0007-erp-uma-empresa-monolito-modular.md)). Tudo roda no mesmo processo, na mesma transação e no mesmo deploy: não há microsserviço, banco por módulo nem barramento de eventos ([ADR 0002](adr/0002-modular-monolith.md)).

| Camada | O que é | Exemplos |
| --- | --- | --- |
| `platform` | O técnico, sem regra de negócio: HTTP, paginação, armazenamento e tempo real | `httpx` (leitura da requisição, respostas e erros), `nullable` (texto vazio vira nulo), `paging` (paginação), `storage` (arquivos), `realtime` (conexões WebSocket e entrega dos avisos) |
| `core` | O negócio compartilhado: quem é a pessoa, o que ela pode, setores, órgãos e contatos | `auth`, `users`, `sectors`, `directory`, `audit` |
| `features` | Um módulo do ERP: as regras de um assunto e as tabelas de que ele é dono | `helpdesk` (chamados, mensagens, WhatsApp, áudio) |
| `server` | Monta o roteador e liga as peças; é o único que conhece várias features | `internal/server`; `cmd/server` sobe o processo |

**Regra de importação (alvo):** `cmd/server` e `server` → `features` → `core` → `platform`. A seta quer dizer "pode importar": uma feature importa o core e o platform; o core importa o platform; o platform não importa nem um nem outro, e ninguém importa para cima. Ou seja, o core nunca importa uma feature, uma feature nunca importa outra, nenhuma das três camadas importa o `server` e o platform não tem regra de negócio. A regra é conferida em dois lugares: pelo `depguard` (`backend/.golangci.yml`), no `make lint`, e pelo teste `TestImportRules` ([backend/internal/architecture/arch_test.go](../backend/internal/architecture/arch_test.go)), que lê os imports dos arquivos e roda no job obrigatório **Testes do backend** do CI (`make test-backend`). Quebrar a regra derruba um dos dois e o merge da PR fica travado.

**Feature é o módulo do ERP.** Uma feature é o pacote que tem as regras de um assunto do sistema (o atendimento, depois os contratos) e as tabelas de que é dona; as regras de cada funcionalidade continuam em [features/](features/). Cuidado com a palavra: **módulo, no banco, é outra coisa** — a tabela `modules` guarda o sistema que um setor atende (Contracheque, Ponto, Férias), cadastrado no setor, e não um módulo do ERP. No código, o módulo do ERP se chama `features`; `modules` continua sendo o catálogo do setor.

**Como duas features conversam.** Uma feature não importa a outra. Quando uma precisa da outra, quem coordena é o `server` ou o `cmd/server`: o core define a pergunta (uma interface) e o `main` liga a implementação da feature que sabe responder; ou um pacote de fluxo importa as duas e expõe a operação combinada, sem ser feature (não tem tabela nem rota própria). A chamada é de função, na mesma transação, sem barramento de eventos. O exemplo é a #538: o `core/users` declara a interface `UpdateBlocker` e pergunta se algo impede desativar o usuário ou trocá-lo de setor; o `helpdesk` responde com os chamados em andamento, na mesma transação que trava o usuário.

**Dono de cada tabela.** Só o dono grava a tabela; outra camada ou feature lê pela consulta do dono, nunca escrevendo por fora. Duas tabelas têm donos divididos, na mesma tabela por enquanto: `sectors` (o core é dono do nome, do ativo e dos módulos atendidos; o helpdesk, das colunas do WhatsApp) e `contacts` (o core é dono do cadastro; o helpdesk, da foto).

| Tabela | Dono |
| --- | --- |
| `users`, `sessions`, `login_attempts` | core |
| `audit_logs` | core |
| `sectors` (nome, ativo, módulos atendidos) | core |
| `sectors` (telefone, provedor, status da conexão do WhatsApp) | helpdesk |
| `modules` | core |
| `organizations`, `municipalities` | core |
| `contacts` (cadastro) | core |
| `contacts` (foto) | helpdesk |
| `contact_sectors`, `contact_modules` | core |
| `tickets`, `ticket_modules` | helpdesk |
| `messages`, `message_actions`, `message_changes`, `message_reactions` | helpdesk |
| `internal_notes` | helpdesk |
| `subjects`, `subject_solutions` | helpdesk |
| `media_files` | helpdesk |
| `protocol_counters` | helpdesk |
| `legacy_launches`, `legacy_launch_settings` (situação do lançamento no legado, a API do lote, do andamento e do Tentar de novo e a fila do robô; quem lança é o robô, #410) | helpdesk |
| `whatsmeow_*` (armazenamento do adaptador) | helpdesk, no adaptador `messaging/whatsmeow` |

O tempo real segue a mesma divisão: o `platform` tem o hub genérico, que só sabe entregar um aviso ao número do setor; os tipos de evento — o aviso de chamado e o de conexão — são do helpdesk, que os publica. O hub não conhece chamado nem WhatsApp.

**Estado atual e o caminho.** O código está a caminho do desenho alvo: a #537 já criou `internal/platform`, com `httpx`, `paging`, `storage` e `realtime` dentro; a #538 já tirou a consulta de chamados do `core/users` — o core declara a interface `UpdateBlocker`, o helpdesk a responde na mesma transação e o `cmd/server` liga as duas; e a #541 já dividiu `core/directory/directory.go` por assunto, no mesmo pacote; e a #539 já moveu o helpdesk para `internal/features/helpdesk`, com `messaging/` e `audio/` dentro; e a #543 já levou os `*_http.go` e o `routes.go` do helpdesk para `internal/features/helpdesk/http`. A mudança continua nas issues, nesta ordem: #540 põe o teste da regra de importação no CI; #542 organiza `db/queries` por dono (`core/` e `helpdesk/`). Os caminhos do helpdesk citados neste documento são os de `internal/features/helpdesk`, e os das rotas os da subpasta `http/`.

## Adaptador de mensageria

A migração futura para a API oficial do WhatsApp (Cloud API) deve consistir em escrever um novo adaptador, sem alterar regras de atendimento nem dados ([ADR 0001](adr/0001-messaging-adapter-whatsmeow.md)).

### Contrato

O pacote `internal/features/helpdesk/messaging` define a interface e os tipos neutros; cada provedor fica em um subpacote (`internal/features/helpdesk/messaging/whatsmeow`, futuramente `internal/features/helpdesk/messaging/cloudapi`).

- **Envio:** `SendText`, `SendMedia` (imagem, vídeo, áudio, documento) e `SendContact` (um cartão neutro, `ContactMessage`) com destinatário, conteúdo e identificador de idempotência; retorna o identificador externo da mensagem.
- **Envio com citação (`TextMessage.Quote`, `MediaMessage.Quote`):** a resposta do responsável citando uma mensagem do chamado, em texto, arquivo ou áudio. Usa o mesmo tipo `Quote` da citação recebida. **Obrigatório** quando há citação: o identificador externo da citada (`ExternalMessageID`). **Opcionais:** se a citada foi enviada pelo setor (`FromSector`; falso = do contato) e o trecho (`Snippet`: tipo e texto, legenda ou nome do arquivo). O Whatsmeow usa os três para montar o contexto da resposta (`ContextInfo`: `StanzaID`, `Participant` e `QuotedMessage`; o texto citando vai como `ExtendedTextMessage`); a API oficial só precisa do identificador. O domínio decide, com o chamado travado, se a mensagem pode ser citada (só do chamado atual, com identificador no WhatsApp e que não seja `unsupported`), grava a citação na mensagem e a lê dela a cada envio, por isso "Reenviar" repete a mesma citação.
- **Envio de reação (`SendReaction`):** a reação do número do setor a uma mensagem, sem apelido. Recebe o contato (`To`), o identificador externo da mensagem alvo (`TargetExternalMessageID`), se a mensagem alvo foi enviada pelo setor (`TargetFromSector`, que o Whatsmeow usa para montar a chave da mensagem e outro provedor pode ignorar) e o emoji; **emoji vazio = remoção**. Não devolve identificador nem espera confirmação de entrega ou leitura. Sem sessão, devolve `ErrNotConnected`; **qualquer recusa do provedor** chega como o mesmo erro neutro `ErrNotAccepted`. O domínio decide antes, com o chamado travado, se é reação ou remoção (o emoji que o setor já mostra remove), envia fora da transação e só grava em `message_reactions` o que o provedor aceitou; recusa não grava nada nem tenta de novo.
- **Edição e exclusão para todos (`EditMessage`, `RevokeMessage`):** a alteração de uma mensagem enviada pelo número do setor pelo XET. Recebem o contato (`To`), o identificador externo da mensagem alvo, a chave de idempotência e, na edição, o tipo da mensagem e o texto ou a legenda inteiros, com o apelido; o arquivo não muda e a edição nunca vira mensagem nova. Devolvem o identificador da alteração no provedor, que o eco traz como `ExternalEventID`. Sem sessão, `ErrNotConnected`; ação que o provedor não tem, `ErrUnsupported`; **qualquer recusa**, inclusive fim do prazo, `ErrNotAccepted`. **Qualquer outro erro é resultado desconhecido** (tempo esgotado) e o domínio não o trata como sucesso nem como recusa. Os prazos do provedor ficam em `Capabilities` (`EditWindow`, `RevokeWindow`; zero = indisponível), que o domínio confere antes de chamar. O Whatsmeow usa `BuildEdit` (texto como `Conversation`; legenda como `ImageMessage`, `VideoMessage` ou `DocumentMessage` só com `Caption`, sem o arquivo) e `BuildRevoke`, com o identificador da alteração derivado da chave, como no envio; tempo esgotado (`context`, `ErrMessageTimedOut`, `ErrIQTimedOut`) volta como resultado desconhecido e o resto como `ErrNotAccepted`. A versão fixada declara 20 minutos para editar (`whatsmeow.EditWindow`); o XET segue os 15 minutos do WhatsApp. A edição de legenda e a revogação reais ainda precisam do teste manual com número de teste. "Excluir para mim" não passa pelo contrato.
- **Eventos recebidos:** mensagem recebida, mensagem enviada por fora do sistema, atualização de status (enviada, entregue, lida, falhou), reação recebida, edição (`MessageEdited`) e exclusão para todos (`MessageRevoked`), mudança de conexão. O adaptador entrega eventos já traduzidos para os tipos neutros; o domínio nunca vê tipos do provedor.
- **Reação recebida (`ReactionReceived`):** a reação do cliente, ou a feita pelo celular do setor, a uma mensagem. Identifica a mensagem alvo **só pelo identificador externo** (`TargetExternalMessageID`), com o contato (como em `Message`), o emoji (vazio = remoção), a hora e se é de grupo. `FromSectorPhone` (reação feita pelo celular do setor, fora do sistema) é **opcional**: o provedor que não sabe informar deixa falso, e a tela não pode depender dele. O domínio grava a reação atual por mensagem e lado em `message_reactions` (ver [data-model.md](data-model.md)); a reação não vira mensagem.
- **Edição e exclusão recebidas (`MessageEdited`, `MessageRevoked`):** o cliente, ou o celular do setor, edita ou exclui para todos uma mensagem. Identificam a mensagem alvo **só pelo identificador externo** (`TargetExternalMessageID`), com o contato, se vem do celular do setor (`FromSector`) e a hora (`At`); a edição traz o novo texto (`Body`). `ExternalEventID` é **opcional**: quando o provedor o informa, reentrega e eco do mesmo evento não gravam de novo. O domínio grava na mensagem e em `message_changes` (ver [data-model.md](data-model.md)); a alteração não vira mensagem nem chamado.
- **Capacidades (`Provider.Capabilities()`):** o que o provedor aceita numa mensagem já enviada: janela de edição (`EditWindow`), janela de exclusão para todos (`RevokeWindow`) e se entrega os eventos de alteração (`ReceivesChanges`). Janela zero = indisponível: o sistema informa que não dá, nunca simula sucesso. O Whatsmeow declara 15 min de edição e 48 h de exclusão e traduz `MESSAGE_EDIT` e `REVOKE` nos eventos neutros; a edição chega também cifrada com o segredo da mensagem original (`SecretEncryptedMessage`), que o adaptador descriptografa e traduz do mesmo jeito, e uma edição sem o segredo (de mensagem anterior à conexão) é só registrada no log, nunca vira mensagem nova (#493). O domínio confere as janelas antes de editar ou excluir para todos (#292).
- **Citação recebida (`Message.Quote`):** a mensagem recebida, ou a enviada pelo celular do setor, pode trazer a mensagem que ela cita. O campo é **opcional por inteiro**: ausente quando não há citação ou o provedor não a identificou. Identifica a citada **só pelo identificador externo** (`ExternalMessageID`) e traz um trecho (`Snippet`: tipo e texto, legenda ou nome do arquivo), **também opcional**, porque um provedor pode entregar só o identificador. A mídia citada não é baixada. Os três casos (sem citação, só identificador, identificador e trecho) são válidos; o domínio liga a citação à mensagem do XET só quando ela está no mesmo chamado e guarda o trecho do provedor (ver [data-model.md](data-model.md)). O Whatsmeow lê a citação do contexto (`ContextInfo`: `StanzaID` e `QuotedMessage`) das mensagens de texto e de mídia.
- **Contato recebido (`TypeContact`, `Message.ContactCards`):** o contato que o cliente envia, ou o enviado pelo celular do setor, chega como mensagem do tipo `contact` com a lista de cartões neutros (`ContactCard`: nome obrigatório; telefones, cada um com os dígitos e o identificador do WhatsApp quando houver; nome do órgão opcional), em ordem, um ou vários. O cartão neutro cobre o vCard do WhatsApp Web e a mensagem `contacts` da API oficial (`name.formatted_name`, `phones[]` com `phone` e `wa_id`, `org`). O vCard nunca sai do adaptador: o Whatsmeow lê `ContactMessage` e `ContactsArrayMessage` (`FN`, ou `N`, ou o nome exibido da mensagem; cada `TEL`, com `waid`; `ORG`, com as partes separadas por vírgula) e deixa de fora o vCard ilegível ou sem nome nem telefone; sem nenhum cartão aproveitável, a mensagem é `unsupported`, como antes, sem erro (#323). No envio (`SendContact`, #324), o Whatsmeow monta o vCard 3.0 (`N` e `FN` com o nome, `ORG` com o órgão, cada `TEL` com `waid`) e envia `ContactMessage` (`DisplayName` + `Vcard`), com o `ContextInfo` da citação quando houver; o `waid` do telefone que vem sem ele é consultado no WhatsApp (`IsOnWhatsApp`, que acerta o nono dígito), e o telefone sem WhatsApp vai sem `waid`. O trecho de um cartão citado é o tipo `contact` com o nome do primeiro cartão, nos dois sentidos.
- **Figurinha recebida (`TypeSticker`):** a figurinha que o cliente envia, ou que vem do celular do setor, chega como mensagem do tipo `sticker`, com o arquivo webp baixado como as outras mídias (`image/webp`) e sem texto. A figurinha Lottie (`IsLottie`), que não é webp, continua `unsupported`; a que não baixa vira `media_unavailable`, como as outras mídias. A citação de uma figurinha é o tipo `sticker`, sem texto, e o `ContextInfo` da resposta leva um `StickerMessage` vazio; o trecho recebido de uma figurinha também é o tipo `sticker`, sem texto (#494). Enviar figurinha não passa pelo contrato.
- **Mídia:** o adaptador baixa a mídia e entrega o conteúdo; o domínio grava pelo adaptador de armazenamento. Acima do limite de recebimento (100 MB), ou se o download falhar depois de algumas tentativas, o adaptador entrega a mensagem sem o conteúdo (`media_unavailable`), sem baixar o arquivo.
- **Conexão:** iniciar, encerrar e consultar status por setor. O pareamento por QR code é específico do Whatsmeow e fica fora do contrato comum, exposto apenas pelo adaptador Whatsmeow (interface opcional `QRPairing`). O evento de conexão informa o telefone da conta vinculada.
- **Contato:** resolver telefone em identificador externo do contato.
- **Foto de perfil (`ProfilePicture`):** a foto que o contato usa no WhatsApp, buscada pela conexão do setor, com três resultados explícitos: `found` (identificador da foto no provedor e as URLs da miniatura e da imagem completa), `none` (sem foto ou escondida de quem pergunta, sem erro) e `unchanged` (o `existingID` enviado ainda é o da foto atual, nada a baixar). As URLs do WhatsApp expiram (spec.md, Armazenamento): quem busca baixa as duas imagens na hora e as guarda. Sem sessão, `ErrNotConnected`; **qualquer outra falha é erro e o resultado é desconhecido**, então nada muda. O Whatsmeow usa `GetProfilePictureInfo` no JID do contato, com `ExistingID`, em duas consultas (`Preview` para a miniatura e normal para a completa), e traduz `ErrProfilePictureNotSet` e `ErrProfilePictureUnauthorized` para `none` (#484). O adaptador falso gera a imagem, controlável pelos testes e pelo modo de ponta a ponta.
- **Agenda:** a leitura dos contatos salvos no número é uma interface opcional (`ContactBook`), no mesmo padrão de `QRPairing`, porque a API oficial pode não oferecer a agenda. Sem ela, a importação de contatos fica indisponível para o setor.

### Conexão do número

- Ao iniciar, o serviço reconecta cada setor ativo que tem conta vinculada (`external_account_id`); as chaves ficam nas tabelas do `sqlstore` do Whatsmeow.
- Conectar um setor sem conta vinculada inicia o pareamento: a API devolve o QR code como imagem PNG, gerada no backend, e a tela mostra a imagem. O código do QR muda a cada 20 segundos (o primeiro dura 60); depois de cerca de 2 minutos sem leitura, o pareamento expira e o setor volta a desconectado.
- O adaptador traduz os estados de conexão em eventos `ConnectionChanged`; o domínio grava o estado no setor. Desvinculado pelo celular (`logged_out`), o setor perde a conta vinculada e só volta por novo QR code.
- Desvincular pela tela de conexão grava primeiro, numa transação, o setor como `logged_out`, sem conta e sem telefone, com auditoria `sector_disconnected` e o autor da ação. Depois do commit, fora da transação, chama `Disconnect` do adaptador. O `ConnectionChanged` que o adaptador emite não gera novo registro, porque o estado já é o mesmo. Se o aparelho não puder ser avisado, a tela pede para removê-lo também pelo celular.
- A tela de conexão e o alerta de desconexão acompanham o estado pelo WebSocket (ver Tempo real). Cada novo código do QR é informado pelo adaptador como um novo `ConnectionChanged` com `connecting`, sem mudança de estado nem auditoria, para a tela trocar a imagem sozinha; o botão de atualizar fica só como recurso extra.

### Adaptador falso

- `internal/features/helpdesk/messaging/fake` implementa o contrato para os testes de integração do backend.
- Com `MESSAGING_PROVIDER=fake`, o servidor usa o adaptador falso no lugar do Whatsmeow. Esse modo existe para os testes ponta a ponta, que rodam contra o backend real: só nele existem as rotas `/api/test/messaging/...`, que simulam a leitura e a troca do QR code, a desconexão do número, mensagens recebidas (texto, imagem, vídeo, áudio, documento e arquivo indisponível), mensagens enviadas pelo celular do setor fora do sistema (`send-outside`, que entram no chamado aberto do contato ou, se ele não tiver um, abrem um chamado iniciado pelo celular), citações nas mensagens recebidas (com trecho, só com o identificador ou sem citação), confirmações de entrega e leitura das mensagens enviadas, reações recebidas (do cliente e do celular do setor, inclusive a remoção), a recusa da próxima reação enviada pelo setor (`fail-next-reaction`), a recusa ou o resultado desconhecido da próxima edição ou exclusão para todos enviada pelo XET (`fail-next-change`, com `result` `refused` ou `uncertain`) e a agenda do número, a foto de perfil do contato (definir e limpar em `/profile-picture`, com a imagem gerada servida em `/profile-pictures/{contato}/{miniatura|completa}`), e, com `/edit`, `/revoke` e `/capabilities` abaixo, as alterações de mensagens. O adaptador falso registra as reações enviadas junto com as mensagens (`SentMessages`), como `messaging.Reaction`, as edições e exclusões para todos enviadas como `messaging.MessageEdit` e `messaging.MessageRevoke`, e as mensagens enviadas com a citação que levam (`Quote`: identificador e, quando informados, quem enviou a citada e o trecho).
- Rotas das alterações de mensagens: `POST /api/test/messaging/sectors/{id}/edit` (alvo, telefone, novo texto) e `/revoke` (alvo e telefone) simulam a edição e a exclusão para todos feitas pelo cliente ou, com `fromSector`, pelo celular do setor; `externalEventId` opcional faz reentrega e eco não gravarem de novo, e `at` (RFC 3339) opcional simula evento atrasado. `POST /api/test/messaging/sectors/{id}/send-outside` (identificador externo, telefone, nome e texto) simula a mensagem enviada pelo celular do setor fora do sistema, com `at` opcional. `POST /api/test/messaging/capabilities` define as janelas em segundos (`editWindowSeconds`, `revokeWindowSeconds`; zero = indisponível) e `receivesChanges`; sem corpo, volta às do WhatsApp (15 min e 48 h, com eventos). Com `receivesChanges` falso, edição e exclusão não chegam.
- O padrão é `whatsmeow`, e em produção essas rotas não existem.

### Regras

- Nada fora de `internal/features/helpdesk/messaging/<provedor>` importa bibliotecas do provedor.
- Os identificadores no banco são neutros (`external_*`) e o setor registra seu provedor (`provider`), permitindo migrar um setor por vez.
- Os testes de integração usam um adaptador falso que implementa o mesmo contrato.

### Diferenças da API oficial a considerar na migração

- Recebimento por webhook HTTP em vez de conexão persistente; exige endereço público com HTTPS.
- Fora da janela de 24 horas desde a última mensagem do cliente, só é possível enviar modelos (templates) aprovados pela Meta. Isso afeta iniciar conversas e a primeira mensagem em transferências entre setores, que hoje são texto livre.
- Cobrança por conversa ou mensagem, conforme a tabela da Meta.
- Não há QR code; o número é registrado na plataforma da Meta.

**Reações recebidas** (pesquisado em 15/11/2026, na [documentação do webhook de reação](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/reaction/)). Nada abaixo muda o que se constrói com o Whatsmeow; o contrato só precisa tolerar.

- **Documentado:** o webhook de reação traz `reaction.message_id` e `emoji`; quando o cliente **remove** a reação, o webhook vem **sem o campo `emoji`** (não vem texto vazio). O contrato mantém "emoji vazio = remoção": o futuro adaptador traduz a ausência do campo para o vazio.
- **Documentado:** o gatilho descrito é o cliente reagir a uma mensagem **enviada pela empresa** nos **últimos 30 dias**.
- **A confirmar na migração** (a documentação consultada não diz; não é proibição): se a reação do cliente a uma mensagem **dele mesmo** (recebida) chega pela Cloud API — se não chegar, simplesmente não há reação, e o contrato não exige o evento; se a reação a uma mensagem com **mais de 30 dias** chega — o XET não impõe limite de idade, e o que chegar o domínio trata pelas regras de reação; e se existe evento de reação **feita pelo celular do setor** (`FromSectorPhone`) — o contrato trata a indicação como opcional.

**Reações enviadas** (lido em 15/11/2026, na [documentação de envio de reação](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/reaction-messages)). Nada abaixo muda o que se constrói com o Whatsmeow; o XET não passa a recusar por conta própria o que a documentação apenas não descreve.

- **Documentado:** a reação **não é entregue** se a mensagem alvo tem **mais de 30 dias**, foi **apagada** ou é ela mesma uma **reação**; a Meta avisa por webhook com o erro `131009`. Para o XET, isso é o erro neutro de falha (`ErrNotAccepted`): a reação não fica gravada, a anterior permanece e a tela avisa. O XET não impõe limite de idade por conta própria.
- **Documentado:** o envio de reação gera só o status `sent` no webhook (sem entregue nem lida). O contrato não espera confirmação de entrega ou leitura da reação.
- **A confirmar na migração** (a documentação consultada não diz; não é proibição): **reagir a uma mensagem do próprio setor** — a página descreve o envio como reação a "mensagem que você recebeu de um usuário" e não fala de mensagem da empresa; o contrato não impede, e uma recusa vira o erro neutro. E a **remoção da reação** — a página de envio não descreve como remover (por exemplo, se um emoji vazio remove); o contrato mantém "emoji vazio = remoção" e o futuro adaptador define como a API oficial faz isso.

**Citações recebidas** (relatório do Igor em #planning, 15/11/2026, e conferência da página de respostas com citação). Nada abaixo muda o que se constrói com o Whatsmeow; o contrato só precisa tolerar.

- **Documentado:** o `context` documentado para respostas recebidas tem só `from` e `id`, **sem o conteúdo citado**: por isso o trecho é opcional no contrato. Fontes: [Messages (referência)](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages/) e [Respostas com citação](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/contextual-replies) (esta página não descreve o `context` do webhook de recebimento).
- **Documentado:** nas páginas atuais de webhook de texto e de imagem, o `context` de resposta não aparece documentado (só os casos de botão e de mensagem encaminhada). Fontes: [Webhook de texto](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/text/) e [Webhook de botão](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/button/).
- **Documentado (indício, documentação antiga):** a API On-Premises diz que o `context` só vem quando o cliente responde a uma mensagem **da empresa**. Fonte: [On-Premises, componentes](https://developers.facebook.com/docs/whatsapp/on-premises/webhooks/components). Serve de indício, não de garantia.
- **A confirmar na migração** (hipóteses; não é proibição): se a citação que o cliente faz de **uma mensagem dele mesmo** chega identificada na Cloud API — pelo indício acima, talvez não, e por isso a citação inteira é opcional no contrato; se existe o evento de mensagem **enviada pelo celular do setor com citação** (`MessageSentOutside`); e se a citação de uma mensagem com **mais de 30 dias** chega — a Meta só diz, para o envio, que a bolha não aparece nesse caso, e para o recebimento não está documentado. Sem trecho, a tela usa a ligação com a mensagem do XET quando houver, e sem os dois mostra "mensagem indisponível".

**Citações enviadas** (lido em 15/11/2026, na [página de respostas com citação](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/contextual-replies)). Nada abaixo muda o que se constrói com o Whatsmeow.

- **Documentado:** para enviar uma resposta citando, basta o `context.message_id` (o identificador da mensagem citada). Por isso, no contrato, quem enviou a citada (`FromSector`) e o trecho (`Snippet`) são opcionais: só o Whatsmeow os usa.
- **Documentado:** a **bolha da citação não aparece** quando a mensagem original foi **apagada** ou já foi para armazenamento de longo prazo, o que a Meta diz ocorrer "tipicamente" **após 30 dias** (salvo armazenamento local ligado). A resposta é entregue mesmo assim; só falta a bolha. O XET não impõe limite de idade à citação.
- **Documentado:** mensagem de reação não pode ser usada como resposta contextual. Não afeta o XET, que não cita reação.
- **A confirmar na migração** (não é proibição): nada além do já listado em "Citações recebidas"; para o envio, a documentação consultada só exige o identificador.

**Edições e exclusões** (a documentação oficial da Cloud API não foi lida nesta consulta; a spec #290 não afirma suporte equivalente). Nada abaixo muda o que se constrói com o Whatsmeow: o contrato já aceita qualquer combinação de capacidades.

- **Documentado no contrato:** editar e excluir para todos são capacidades do provedor, declaradas em `Capabilities` (`EditWindow`, `RevokeWindow`; zero = indisponível, e `ReceivesChanges` diz se os eventos chegam). Se a Cloud API não oferecer uma das operações, ou oferecer com outro prazo, o futuro adaptador declara isso e o domínio informa que a ação não está disponível: nunca simula sucesso nem grava a alteração sem a resposta do provedor.
- **A confirmar na migração** (hipóteses; não é proibição): se a Cloud API permite editar uma mensagem enviada e por quanto tempo; se permite revogar para todos e por quanto tempo; e se entrega os eventos de edição e revogação feitos pelo cliente ou pelo celular do setor. Os prazos do Whatsmeow (15 minutos de edição e dois dias de exclusão, os do WhatsApp) não são copiados para outro provedor.
- **Fora do provedor:** "excluir para mim" é ocultação só no XET, para todo o setor, e não depende de capacidade alguma. O WhatsApp não garante que uma mensagem excluída para todos suma de todos os aparelhos, e o XET não promete isso em nenhum dos dois casos.

## Robô do legado

O lançamento no sistema legado da 4R é feito por um app à parte, em `robot/`, em
TypeScript + Playwright, que usa a tela do legado como uma pessoa faria (spec
[#410](https://github.com/gcaspp-labs/xet/issues/410)). O app roda num contêiner
próprio (`legacy-robot`), como descrito abaixo; a decisão do adaptador dentro do
robô fica nesta seção.

- O legado fica atrás de um **contrato neutro** (`robot/src/legacy/adapter.ts`):
  `launch(data) → { legacyNumber }` e `find(protocol) → { legacyNumber } | null`.
  O lançamento neutro traz protocolo, fim do chamado, contato, código do cliente,
  setor, usuário, sistema, solicitação e resolução; o adaptador da 4R traduz para
  os campos da tela.
- **Erros neutros:** `unavailable`, `loginRefused`, `screenUnknown`, `fieldRefused`
  (com a mensagem que o legado mostrou) e `resultUnknown`. Quem decide o que fazer
  com cada um é o XET; o robô não guarda fila nem dado.
- Uma implementação **real** (`fourr.ts`) e uma **falsa** (`fake.ts`). A falsa
  registra o que recebeu e simula cada erro, e é a que os testes usam; nenhum teste
  toca a base real.
- **Navegação:** o legado não tem endereço direto para o Cadastro de Atendimentos;
  o robô entra pela página inicial, faz login só quando ela pede a senha, fecha o
  aviso de aniversariante quando ele aparece e percorre Movimento → Atendimentos →
  Técnicos → "+". O caminho é provado por uma tela falsa local nos testes, sem
  tocar no 4R.
- **Sessão:** um navegador e um contexto por processo, reaproveitados entre
  lançamentos, um por vez; login novo só quando o legado volta a pedir.
- **Credenciais** só de `LEGACY_BASE_URL`, `LEGACY_USER` e da senha: no contêiner,
  do arquivo apontado por `LEGACY_PASSWORD_FILE` (Docker secret); fora dele, de
  `LEGACY_PASSWORD`, no ambiente do robô.

### Contêiner

- **Serviço `legacy-robot`** em `deploy/compose.yml`, construído por
  `robot/Dockerfile` (Node 24 + Chromium do Playwright). O `npm ci` e o build
  saem de uma imagem de compilação; a de execução leva só as dependências de
  produção, o Chromium com as bibliotecas do sistema e o `dist/src` (os testes
  compilados ficam na imagem de compilação). O processo começa em
  `node dist/src/main.js`, o laço de trabalho do #413, e roda como usuário
  comum (uid 1001), nunca root: o Chromium do Playwright sobe sem o sandbox
  dele e só precisa de um `HOME` gravável.
- **Profile `robot`:** o serviço só sobe com `--profile robot` (ou
  `COMPOSE_PROFILES=robot`). Sem ele, o XET sobe sem o robô e sem as
  credenciais dele. As variáveis usam `:-` e não `:?` porque o Compose
  interpola o arquivo inteiro antes de aplicar o profile; com o profile ligado
  e alguma chave faltando, só o robô sai com `invalidConfig` e reinicia com
  espera crescente até as chaves entrarem; o resto do stack segue no ar.
- **Por que um app separado:** o Chromium roda com as próprias bibliotecas e
  limites e não divide processo com o backend. Se a tela do legado travar o
  navegador, o backend e o WhatsApp continuam no ar; o contêiner reinicia
  sozinho (`restart: unless-stopped`) e volta a perguntar ao XET.
- **Rede:** o serviço não publica porta. Entra em duas redes do Compose:
  `robot-internal` (`internal: true`, compartilhada só com o backend), por onde
  fala a API interna do XET e recebe o `POST /wake`; e `robot-egress`, em que só
  ele está, para alcançar a tela do legado na internet. Assim nenhum outro
  serviço alcança o robô. O `depends_on` do backend é `service_started`: se o
  backend estiver fora do ar, o robô sobe, falha ao perguntar, espera e volta a
  tentar sozinho quando ele voltar, sem reiniciar o contêiner.
- **Parada:** `stop_grace_period: 20s`. Com o padrão de 10 s, o Docker mandaria
  SIGKILL no meio da devolução final do resultado (o robô tenta devolvê-lo uma
  vez, com limite de 15 s, depois do SIGTERM). O profile também entra na
  descida: o `make down` já passa `--profile robot` (`COMPOSE_PROFILES=robot
  make down`). Sem ele, o `down` pode deixar o `legacy-robot` no ar e falhar ao
  remover as redes `robot-internal` e `robot-egress` ("network has active
  endpoints").
- **Variáveis:** no robô, `XET_INTERNAL_URL=http://backend:8080`,
  `LEGACY_ROBOT_TOKEN` e, do legado, `LEGACY_BASE_URL`, `LEGACY_USER` e
  `LEGACY_PASSWORD_FILE`; a porta do `POST /wake` dentro do contêiner é `8090`,
  padrão definido só no `ENV` do `robot/Dockerfile`. No backend,
  `LEGACY_ROBOT_TOKEN` e `LEGACY_ROBOT_URL=http://legacy-robot:8090`.
- **Senha por Docker secret:** o Compose cria o secret `legacy_password` a partir
  de `LEGACY_PASSWORD` do `.env` e o monta em `/run/secrets/legacy_password`, só no
  `legacy-robot`; o serviço recebe apenas o caminho em `LEGACY_PASSWORD_FILE`. O
  valor não entra no ambiente do contêiner, então não aparece no `docker inspect`,
  e continua fora do backend, do banco, do repositório e do log (o logger troca o
  valor por `***`). Com o profile `robot` ligado, `LEGACY_PASSWORD` precisa existir
  no `.env` (vazia é aceita; ausente faz o Compose recusar a subida). Trocar a
  senha exige recriar o contêiner (`up -d --force-recreate legacy-robot`), porque o
  `up -d` sozinho não atualiza o conteúdo do secret. Se o Compose do servidor não
  aceitar `environment:` como origem, o fallback é `file:` com a senha em
  `/etc/xet/legacy_password` (modo 600, fora do repositório), como descrito em
  `robot/README.md`. `deploy/.env.example` lista as chaves sem valor.
- **Memória:** limite de **2 GiB** (`mem_limit` e `memswap_limit`) e **2 CPUs**.
  É a folga para o Chromium sem janela com uma página aberta, que o robô reaproveita
  entre lançamentos e usa um por vez. No contêiner desta entrega, o robô com o
  Chromium iniciado e ocioso ficou em cerca de 120 MiB; o pico é na navegação. A
  conta final para o servidor (i5-10400, 15 GiB, dividido com backend, Postgres e
  o `transcriber` de 2 GiB) é conferida com o @sysadmin antes do deploy, com o
  número registrado no ticket [#436](https://github.com/gcaspp-labs/xet/issues/436).

### API interna XET ↔ robô

O XET é o dono da fila; o robô só executa. A conversa fica em `/internal/legacy/`,
fora de `/api` e da sessão de usuário, autenticada por `Authorization: Bearer
<LEGACY_ROBOT_TOKEN>` (comparada em tempo constante). Sem o token no ambiente, as
rotas não são montadas e respondem `404`; o servidor registra um aviso na subida.
O Caddy não repassa `/internal`: só o robô alcança as rotas, pela rede interna do
Compose. O endereço do robô vai em `LEGACY_ROBOT_URL`, para o aviso `POST /wake`
(limite de 2 segundos; falha é ignorada, porque o robô pergunta sozinho a cada
minuto).

- `POST /internal/legacy/next` reserva um lançamento com trava no banco e devolve
  o `claimId` com os dados neutros, ou `204`. Reserva sem resposta há 10 minutos
  vira resultado desconhecido; de-para faltando é gravado como erro e não chega
  ao robô.
- `POST /internal/legacy/results` recebe o resultado da reserva e grava *Lançado*
  com o número ou *Erro* com o tipo e o motivo. Resultado repetido, vencido ou de
  outro pedido é recusado com `409`.

As regras de situação, novas tentativas e espera crescente estão em
[features/legacy-launch.md](features/legacy-launch.md).

## Regras críticas no banco

As regras de concorrência, idempotência e auditoria estão no `AGENTS.md` (Idempotência, concorrência e consistência), e as restrições que as garantem, em [data-model.md](data-model.md).

## Ciclo de vida do servidor

- Em SIGTERM, SIGINT ou erro ao escutar a porta, o servidor cancela e aguarda a reconexão inicial dos setores e a limpeza de sessões antes de fechar o provedor de mensagens e o pool do banco, preservando o erro original da escuta. A drenagem HTTP tem prazo de 15 s; a parada das transcrições e a espera do trabalho em segundo plano continuam iguais.

## Tempo real

- O painel recebe novas mensagens, mudanças de fila, responsáveis e status da conexão por WebSocket, filtrados pelo setor do usuário (todos, para o administrador). Os eventos são avisos, e os dados vêm sempre pela API ([ADR 0003](adr/0003-realtime-notices-not-data.md)).
- Um único endpoint, `GET /api/ws`, autenticado pelo cookie de sessão. O servidor mantém em memória apenas as conexões abertas (pacote `internal/platform/realtime`), protegidas por mutex; cada conexão guarda o usuário e só recebe eventos dos setores a que ele tem acesso. O hub só entrega: os tipos de evento e o JSON (`ticket` com `ticketId`, `connection` sem ele) são definidos pelo helpdesk, em `internal/features/helpdesk/events.go`.
- Os eventos são avisos, não dados: `{"type": "ticket", "sectorId": 1, "ticketId": 10}` quando um chamado é criado, recebe ou envia mensagem, muda a situação de entrega de uma mensagem, é assumido ou transferido, ou quando o nome ou o cadastro do contato muda (um aviso por chamado aberto dele), e `{"type": "connection", "sectorId": 1}` quando muda a conexão do número. A interface recarrega pela API o que mudou (TanStack Query), que continua sendo a única fonte dos dados e das permissões.
- Os eventos são publicados somente depois do commit da transação. A publicação não bloqueia: uma conexão lenta, com a fila de saída cheia, é encerrada, e a interface reconecta e recarrega tudo.
- A interface reconecta sozinha após queda, com espera crescente, e recarrega os dados ao reconectar, para não perder eventos do intervalo. Enquanto a conexão está caída, a tela mostra um aviso de que a atualização em tempo real foi interrompida.
- A sessão é conferida a cada minuto enquanto a conexão está aberta, sem renovar a expiração (só requisições do usuário renovam); sessão encerrada, expirada ou usuário desativado fecha a conexão.
- No desenvolvimento, o proxy do Vite repassa o WebSocket (`ws: true`); no Caddy, o `reverse_proxy` já o repassa. O túnel mantém o `Host` original, porque o WebSocket confere a origem.
- O dashboard usa os mesmos avisos de chamado para recarregar os números, sem evento nem tabela próprios. Ele é calculado na hora, a partir de `tickets`, `ticket_modules` e `messages`, sem migração.
- O sino e os alertas do navegador comparam a fila recarregada com a anterior para saber o que entrou; não há evento nem tabela de notificações. Notificação do navegador exige HTTPS ou `localhost`. O som é gerado no navegador, sem arquivo nem biblioteca, e só toca depois de a pessoa interagir com a página.

## Autenticação

- Login com e-mail e senha (hash bcrypt), sessão gravada no PostgreSQL e cookie seguro (HttpOnly).
- Senhas redefinidas por administradores e supervisores; sem recuperação automática.
- Cookie `xet_session` com token aleatório de 32 bytes (somente o hash SHA-256 é gravado), `HttpOnly`, `SameSite=Lax` e `Secure` (desligável por `COOKIE_SECURE=false` no desenvolvimento sem HTTPS). Expiração deslizante de 12 horas, renovada a cada requisição autenticada.
- Limite de tentativas na tabela `login_attempts`, sem estado em memória: a tentativa é contada em transação, antes de conferir a senha, e bloqueio responde 429. O IP é o da conexão; com `TRUST_PROXY=true`, é o último valor de `X-Forwarded-For`, o que o Caddy grava a partir de `CF-Connecting-IP`, porque a conexão que ele recebe é sempre a do `cloudflared`. O Compose liga essa opção porque o backend só é alcançado pelo Caddy, e o Caddy só pelo túnel, sem porta publicada; fora disso ela fica desligada, para o cabeçalho não ser forjado.
- Senhas comuns: lista própria em `core/users/common_passwords.txt`, embutida no binário, sem serviço externo.
- Limpeza: uma rotina do serviço apaga, ao iniciar e a cada hora, as sessões expiradas e as tentativas de login vencidas.
- Rotas da API ficam sob `/api`. Sem sessão válida a resposta é 401; com sessão, mas sem permissão (papel ou setor), 403.
- O primeiro administrador é criado pelo comando `server create-admin` (nome, e-mail e senha), executado no próprio binário do backend; a senha é lida da entrada padrão para não ficar no histórico do shell (`make create-admin` / `make dev-create-admin`).

## Áudio e mídia

- O WhatsApp usa áudio OGG/Opus e o navegador grava em WebM/Opus (MP4 no Safari); o backend converte o áudio gravado com ffmpeg antes de enviar.
- A gravação chega na mesma rota de envio de arquivos (`POST /api/tickets/{id}/messages`, multipart), no campo `voice` em vez de `file`. O pacote `internal/features/helpdesk/audio` grava a entrada num arquivo temporário (MP4 exige leitura com saltos, que um pipe não permite), converte para OGG/Opus mono a 16 kHz (`libopus`, 32 kbit/s) e lê a duração da última página OGG. Só o arquivo convertido é guardado, com o tipo `audio/ogg; codecs=opus`, e enviado com a marcação de mensagem de voz (PTT no Whatsmeow). O arquivo sai a 16 kHz, a taxa das notas que o próprio aplicativo do WhatsApp grava, e com a onda de 64 valores (de 0 a 100) que ele desenha ao lado da mensagem, lida do arquivo convertido (`audio.Waveform`, em 8 kHz). A onda é só desenho: sem ela a nota ainda toca, e a falta não impede o envio (#399).
- A conversão acontece depois da conferência de idempotência: repetir o envio devolve a mensagem registrada sem converter de novo.
- O `ffmpeg` (com `libopus`) precisa estar instalado onde o backend roda: na imagem Docker do backend, no CI e na máquina de desenvolvimento.
- Imagens e vídeos são exibidos com pré-visualização no painel. Áudios, recebidos ou gravados, tocam num player próprio, feito sobre um elemento `<audio>` sem os controles nativos, para seguir o design system. A rota `GET /api/media/{id}` atende pedidos parciais (`Range`), para os players avançarem e voltarem.

### Transcrição de áudio

O áudio recebido do cliente pode virar texto quando o atendente clica em **Transcrever** (spec #569, ticket #570); nada é transcrito sozinho, e os áudios antigos têm o mesmo botão. O texto fica em `message_transcriptions` (ver [data-model.md](data-model.md)) e é o mesmo para todos que veem o chamado, aberto ou encerrado.

- **Fila:** um único processo em segundo plano no backend, no helpdesk (`internal/features/helpdesk/transcription.go`). Pega o pedido `pending` mais antigo, marca `processing`, lê o arquivo pelo `internal/platform/storage`, chama o serviço e grava `done` com o texto ou `failed` com um motivo curto, só de log e diagnóstico. Um áudio por vez; o índice único parcial em `processing` garante que nunca há dois ao mesmo tempo. Cada áudio tem 5 minutos de tempo limite e, ao iniciar, o que ficou `processing` volta para `pending` e é processado sem um clique novo. Clicar de novo sobre `pending`, `processing` ou `done` devolve o estado atual; `failed` reabre o mesmo pedido. O serviço atende um áudio por vez e responde `429 busy` enquanto está ocupado; a fila trata esse caso como "tentar mais tarde": o pedido volta para `pending` e é tentado de novo, sem virar falha. Só erro de verdade — outro 4xx, 5xx, resposta inválida ou tempo limite — vira `failed`.
- **Serviço:** o próprio helpdesk chama a API com `net/http` (`transcription_client.go`), na URL de `TRANSCRIBER_URL`, como o `directory` faz na consulta de CNPJ: não há adaptador nem interface, porque não há segunda implementação prevista. A chamada é `POST {TRANSCRIBER_URL}/transcribe`, com os bytes do áudio no corpo e a resposta `{"text": "..."}`; resposta de erro, resposta inválida e demora viram falha. O serviço em si (Python, Whisper small, contêiner com 2 núcleos e 2 GB) é o [ticket #571](https://github.com/gcaspp-labs/xet/issues/571), descrito junto com as bibliotecas Python e o `deploy/compose.yml`.
- **Configuração:** `TRANSCRIBER_URL` aponta para o serviço. Vazia quer dizer função desligada: a rota responde que está desligada e nada entra na fila. Nos testes de integração e no servidor dos testes ponta a ponta, um serviço falso em `internal/testapi/transcriberfake` responde no lugar do modelo, e o cliente HTTP real fala com ele; com `MESSAGING_PROVIDER=fake`, os controles do falso ficam em `/api/test/transcriber` (`/hold`, `/release`, `/fail`, `/invalid`, `/busy`), como a API de CNPJ falsa.
- **Tempo real:** cada mudança de estado publica o aviso de chamado do hub (`{"type": "ticket", ...}`) depois do commit; o aviso não leva o texto, e a tela busca a conversa de novo (ADR 0003). Clique repetido sobre `pending`, `processing` ou `done` não muda o estado e não publica aviso.

## Consulta de CNPJ

O formulário de órgão consulta o CNPJ na [BrasilAPI](https://brasilapi.com.br/docs) (`GET /api/cnpj/v1/{cnpj}`), pelo backend e fora de qualquer transação. Não há adaptador, porque não há segunda implementação prevista: o pacote `directory` chama a API com `net/http`, na URL de `CNPJ_API_URL`, que aponta para um servidor falso nos testes.

A comparação com CNPJá e ReceitaWS está em [research/cnpj-lookup.md](research/cnpj-lookup.md).

- **Escolha:** a BrasilAPI devolve o código IBGE e responde com 404 claro quando não encontra o CNPJ. O cadastro de órgãos tem pouco volume, então a falta de limite publicado pesa pouco, e um limite ou uma queda só levam ao aviso.
- **CNPJ alfanumérico:** a chamada é aceita, mas ainda não foi testada com um CNPJ alfanumérico registrado.
- **Dados usados:** só `razao_social` e `codigo_municipio_ibge`; nada é guardado. O município é procurado por `municipalities.ibge_code`.
- **Falhas:** 404 vira "não encontrado"; qualquer outra resposta, resposta inválida ou demora acima de 8 segundos vira "indisponível". Em ambos os casos, o cadastro manual continua disponível.

## Monitoramento

- Logs estruturados do backend.
- Status da conexão de cada setor visível no painel dos supervisores, com reconexão por QR code.
- Teste de carga simulando 120 atendentes simultâneos antes da expansão.

## Integração contínua

- GitHub Actions (`.github/workflows/ci.yml`) a cada PR e a cada push na `develop` e na `main`.
- Os jobs chamam os mesmos alvos do `Makefile` usados localmente, para que o CI e a máquina do desenvolvedor rodem a mesma coisa: `make lint`, `make test-backend`, `make test-transcriber` (job **Testes do transcriber**), `make test-robot` (job **Testes do robô**), `make test-e2e` e `make check-generated` (código do sqlc e `go mod tidy` em dia com o commit).
- Os runners Ubuntu já têm Docker, usado pelo testcontainers, pelo golangci-lint, pelo sqlc e pelo banco dos testes ponta a ponta.
- Cada job tem limite de 15 minutos; as duas partes em paralelo do **Testes ponta a ponta** (e2e) têm 30 minutos cada porque instalam o navegador do Playwright (#592, #596, #950), para que um passo travado (por exemplo, um mirror lento) falhe logo em vez de prender o runner. As partes rodam com `--shard=N/2` e um job final com o nome **Testes ponta a ponta** (o que a trava de merge confere) só passa quando as duas terminam em `success` (#951).
- No CI o `ffmpeg` vem do binário estático da imagem `mwader/static-ffmpeg`, fixada por digest no `Makefile` (`make ci-ffmpeg`), em vez do `apt-get`, que levava mais de um minuto e chegou a travar.
- O lint do backend monta no container os caches do Go e do golangci-lint (`LINT_CACHE_DIR`, padrão `~/.cache/xet-lint`), guardados no CI com `actions/cache`.
- Quando os testes ponta a ponta falham, o relatório e os traces do Playwright ficam como artefato por 7 dias, um por parte (`playwright-report-parte-1`, `playwright-report-parte-2`).
- Os testes ponta a ponta rodam contra o build de produção do frontend (`vite build` + `vite preview`, com o mesmo proxy de `/api`), não contra o servidor de desenvolvimento ([ADR 0006](adr/0006-e2e-against-production-build.md)).

## Bibliotecas padrão

Estas são as bibliotecas adotadas como padrão. Incluir uma biblioteca fora desta lista exige justificativa registrada aqui antes de usá-la.

### Backend (Go)

O backend usa a biblioteca padrão do Go sempre que ela resolve bem; dependências externas só onde trazem ganho claro.

| Uso | Biblioteca |
| --- | --- |
| Linguagem | Go 1.26+ |
| Roteador HTTP | `github.com/go-chi/chi/v5` |
| Validação de entrada | `github.com/go-playground/validator/v10` |
| PostgreSQL | `github.com/jackc/pgx/v5` |
| WhatsApp | `go.mau.fi/whatsmeow` (sessões no PostgreSQL via `sqlstore`) |
| QR code | `github.com/skip2/go-qrcode`: gera no backend a imagem PNG do QR code de pareamento do Whatsmeow. Gerar a imagem no servidor evita uma biblioteca de QR no frontend; a tela só exibe a imagem |
| WebSocket | `github.com/coder/websocket` |
| Hash de senha | bcrypt de `golang.org/x/crypto` |
| Migrações | `github.com/pressly/goose/v3`, como biblioteca: as migrações ficam embutidas no binário e são aplicadas ao iniciar o servidor e na preparação dos testes |
| Testes de integração | `github.com/testcontainers/testcontainers-go` (PostgreSQL real) |
| Conversão de áudio | `ffmpeg` (binário no container, chamado via `os/exec`) |

Resolvido com a biblioteca padrão ou com o banco, sem dependência:

- Sessões de login: tabela `sessions` no PostgreSQL e cookie seguro (HttpOnly, expiração, novo identificador a cada login).
- Configuração: variáveis de ambiente lidas com `os.Getenv`.
- Logs: `log/slog`, saída JSON.
- Identificadores: gerados pelo PostgreSQL.
- Testes: pacote `testing`.

Ferramentas de desenvolvimento (não entram no binário, executadas via Docker com versão fixada no `Makefile`): `sqlc` (queries tipadas, `make sqlc`) e `golangci-lint`.

### Frontend (React)

| Uso | Biblioteca |
| --- | --- |
| Build | Vite |
| Linguagem | TypeScript (modo `strict`) |
| Framework | React |
| Rotas | React Router |
| Dados do servidor | TanStack Query |
| Formulários | React Hook Form + Zod (validação), ligados por `@hookform/resolvers` |
| Estilo | Tailwind CSS |
| Design system | `github:gcaspp-labs/glab-design-system` (tokens, logos), fixado por commit; aplicação em [design.md](../design.md) |
| Componentes | shadcn/ui (estilo `base-nova`, sobre Base UI; padrão atual do shadcn), adaptado ao design system |
| Tema | Preferência guardada no `localStorage` do navegador, por aparelho, e aplicada em `data-theme` antes de pintar a tela. Não vai para o banco |
| Fontes | `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-serif`, `@fontsource/ibm-plex-mono` (servidas localmente) |
| Ícones | lucide-react, com traço 1,7 |
| Notificações na tela | sonner |
| Datas | date-fns (locale pt-BR) |
| Dados de emojis | `emojibase-data` 18.0.0 (MIT): catálogo local com nomes em português para busca; o pacote completo ocupa cerca de 52 MB instalado, mas só o arquivo compacto em português (584 kB antes da compressão) entra no frontend. A busca por nome é feita no próprio navegador, sem serviço externo. O backend aceita como reação só um emoji que existe, **por inteiro**, nesse catálogo: a sequência toda tem de estar na tabela (`helpdesk/emoji_catalog.txt`, código próprio embutido por `helpdesk/emoji.go`, com os grupos que o seletor mostra e cada emoji com todos os tons de pele, cerca de 4.000 sequências). Peças válidas combinadas fora do catálogo (`👍‍👨`), símbolo sem o seletor de variação do catálogo (`☺` em vez de `☺️`; a forma curta é recusada, não corrigida) e par de indicadores sem bandeira (`🇽🇽`) são recusados. O limite é o catálogo da versão do pacote: um emoji mais novo só passa depois de regerar a tabela. A tabela é gerada, não escrita à mão: com `npm ci` no frontend, rode em `backend/` `go test ./internal/features/helpdesk -run TestEmojiCatalogFollowsThePicker -update-emoji-catalog`. O mesmo teste falha quando a versão do pacote ou os grupos do seletor mudam sem a tabela (confere os arquivos do repositório, sem `node_modules`) e, com `node_modules` instalado, quando qualquer emoji do seletor difere da tabela. O `make check-generated` (alvo `check-emoji-catalog`, com `npm ci` no frontend) regera a tabela e falha se ela mudar; no CI isso roda no job "Código gerado", fora dos testes do backend |
| Tempo real | WebSocket nativo do navegador |
| Gravação de áudio | MediaRecorder nativo do navegador |
| Testes ponta a ponta | Playwright |
| Lint | oxlint |
| Formatação | Prettier |

O oxlint substitui o ESLint ([ADR 0005](adr/0005-oxlint-instead-of-eslint.md)).

### Carregamento e build do frontend

- O id do build é injetado no bundle por `define` e gravado em `/version.json` no fim do build (plugin `versionFile`). Em produção o app compara os dois ao abrir, ao voltar para a janela e a cada 5 minutos; quando há versão nova, recarrega sem aviso. A mesma conferência é feita quando o carregamento de um chunk falha (por exemplo, arquivo removido após deploy) e usa a guarda `xet.app-version-reloaded` por id publicado no `sessionStorage`: recarrega uma vez só e nunca entra em ciclo. Se a versão for a mesma ou a conferência falhar, fica o aviso com `Tentar novamente`. O texto do rascunho fica no `localStorage`; anexo e áudio não enviados não persistem (regra 43 de [features/conversation.md](features/conversation.md)). Enquanto o compositor do chamado está aberto, os chunks da tela já estão carregados; a falha de chunk ocorre na entrada de outra rota ou em link direto, então a recarga nova não acrescenta perda ao que a regra 17 de [features/interface.md](features/interface.md) já permite.
- O login é o único módulo estático; o restante é dividido em `lazy-app` (layout autenticado, Helpdesk, Contatos, Órgãos e Não encontrado) e `lazy-admin` (Dashboard, administração e Conexão). `lazy-admin` é importado dinamicamente por `lazy-app`, que sempre carrega antes pelo layout; assim os módulos compartilhados ficam em `lazy-app` e não surge um terceiro chunk comum. Em `/` e `/login`, o `lazy-app` não é baixado sem sessão: `/` sem sessão (inclusive o PWA com sessão expirada), `/login` e endereços sem rota registrada (como `/contatos/abc`) só baixam os módulos iniciais; com sessão válida em `/`, o layout carrega o `lazy-app` depois de confirmar a sessão. Em link direto que corresponde a uma rota protegida registrada, inclusive parametrizada (`/chamados/:ticketId`), o `lazy-app` é iniciado em paralelo ao `/auth/me` para preservar a primeira abertura em rede lenta; se a sessão tiver vencido nesse link, o módulo pode ser baixado antes do redirecionamento ao login. Depois de autenticar, o login mostra o carregamento enquanto espera o `lazy-app` antes de navegar; durante o `POST /auth/login` e em senha errada o formulário permanece montado.
- O `modulePreload` do Vite resolve dependências apenas para o HTML (`hostType === 'html'`), mantendo os preloads iniciais, e não cria `<link rel="modulepreload">` para `import()` dinâmico. No WebKit (Playwright 27.2) um `modulepreload` que falha envenena a URL e impede o `import()` de recuperar no retry na mesma aba; sem esses links, o retry funciona em Chromium, Firefox e WebKit. O carregamento mostra `RouteLoading` (status acessível, foco preservado), falha em `RouteLoadError` (alerta e `Tentar novamente`) e o componente resolvido fica em cache para não piscar ao remontar a rota.
- No servidor de desenvolvimento, `allowedHosts` aceita `.ts.net` para abrir pelo nome MagicDNS do Tailscale; o proxy de `/api` repassa WebSocket (`ws: true`) e mantém o `Host` original, conferido na verificação de origem do backend; `/health` também é repassado.

### Transcrição (Python)

O serviço `transcriber` é a única parte em Python do sistema: o motor de transcrição só existe nessa linguagem e fica isolado num contêiner com limite de CPU e memória ([ADR 0008](adr/0008-servico-de-transcricao-separado.md)).

| Uso | Biblioteca |
| --- | --- |
| Linguagem | Python 3.12 |
| HTTP | `http.server` da biblioteca padrão: o serviço tem dois endpoints e uma transcrição por vez, sem precisar de framework |
| Motor | `faster-whisper` 1.2.1, modelo `small`, `compute_type=int8`, `language=pt`, `cpu_threads=2`, `beam_size=5` |
| Áudio | `ffmpeg` (binário no contêiner): converte o áudio recebido para wav 16 kHz mono; as amostras vão ao `transcribe`, sem `decode_audio` |
| Amostras | `numpy` 2.5.5: recebe o wav que o ffmpeg devolve e o entrega ao `transcribe` como um array `float32` normalizado |
| PyAV | `av` 13.1.0, fixado junto com o faster-whisper; o PyAV 14 tirou o argumento `metadata_errors` que o `decode_audio` usa |

As versões ficam presas em `transcriber/requirements.txt` — `faster-whisper`, `av`, `numpy` e `ctranslate2` (o motor de inferência por baixo do faster-whisper) — na combinação testada com a suíte e com o modelo real; o modelo é baixado no build e a imagem roda com `HF_HUB_OFFLINE=1`.

## Estrutura do repositório

Hoje:

```
backend/                 Serviço Go
  cmd/server/            Ponto de entrada
  internal/platform/     Técnico, sem regra de negócio
    httpx/               Leitura da requisição, respostas e erros
    nullable/            Texto vazio vira nulo
    paging/              Paginação
    storage/             Armazenamento de arquivos
    realtime/            Conexões WebSocket e entrega dos avisos (os eventos são do helpdesk)
  internal/core/         Negócio compartilhado
    auth/                Login, sessão, permissões e middlewares
    users/               Cadastro de usuários e senhas
    sectors/             Setores e módulos vendidos
    directory/           Órgãos e contatos
    audit/               Conjuntos de alterações da auditoria
  internal/features/     Módulos de negócio
    helpdesk/            Central de atendimento
      messaging/         Contrato e adaptadores do WhatsApp
      audio/             Conversão das gravações
  internal/server/       Monta o roteador com as rotas de cada módulo
  internal/testapi/      Sobe o servidor para os testes de integração
  internal/db/           Código gerado pelo sqlc (não editar)
  internal/config/       Configuração por variáveis de ambiente
  internal/testdb/       Bancos isolados para testes de integração
  db/migrations/         Migrações (goose), embutidas no binário
  db/queries/            SQL para o sqlc, por dono: core/ e helpdesk/
frontend/                Aplicação React
transcriber/             Serviço Python de transcrição de áudio
deploy/                  Docker Compose, Caddyfile
```

Alvo da reestruturação (#537–#543), com as três camadas:

```
backend/                 Serviço Go
  cmd/server/            Ponto de entrada; monta as peças
  internal/platform/     Técnico, sem regra de negócio
    httpx/               Leitura da requisição, respostas e erros
    nullable/            Texto vazio vira nulo
    paging/              Paginação
    storage/             Armazenamento de arquivos
    realtime/            Hub das conexões WebSocket (os eventos são do helpdesk)
  internal/core/         Negócio compartilhado
    auth/                Login, sessão, permissões e middlewares
    users/               Cadastro de usuários e senhas
    sectors/             Setores e módulos atendidos
    directory/           Órgãos e contatos
    audit/               Conjuntos de alterações da auditoria
  internal/features/
    helpdesk/            Central de atendimento
      http/              Rotas e respostas HTTP (#543)
      messaging/         Contrato e adaptadores do WhatsApp
      audio/             Conversão das gravações
  internal/server/       Monta o roteador com as rotas das features
  internal/testapi/      Sobe o servidor para os testes de integração
  internal/db/           Código gerado pelo sqlc (não editar)
  internal/config/       Configuração por variáveis de ambiente
  internal/testdb/       Bancos isolados para testes de integração
  db/migrations/         Migrações (goose), embutidas no binário
  db/queries/            SQL para o sqlc, por dono: core/ e helpdesk/ (#542)
frontend/                Aplicação React
transcriber/             Serviço Python de transcrição de áudio
deploy/                  Docker Compose, Caddyfile
```

As regras entre as camadas estão em "Monólito modular"; enquanto a #540 não entra, quem as garante é o `depguard`, em `backend/.golangci.yml`. Feature nova ganha pasta em `internal/features/`, uma regra no `depguard` e uma linha em `internal/server`.

Cada pacote com rotas expõe um `Handler` com `Routes(r chi.Router)`; `internal/server` só os monta. A pasta `http/` declara o pacote com o nome da feature e o sufixo (`helpdeskhttp`), porque `http` sozinho colidiria com a biblioteca padrão. As rotas de `auth` ficam fora da exigência de sessão, porque incluem o login, e as dos demais já chegam com ela.

Ficam como estão, porque separá-los exigiria mudar o banco ou uma regra: `sectors` mantém as colunas do WhatsApp, gravadas por `helpdesk/connection.go`; `audit_logs` mantém a chave para `tickets`. Pelo mesmo motivo, a rota de edição de contato (`PUT /api/contacts/{id}`) fica em `helpdesk/http/contact_http.go`: ela completa o órgão dos chamados abertos do contato, regra que é do atendimento. A consulta de chamados saiu de `core/users` na #538: o core pergunta pela interface `UpdateBlocker` e o helpdesk responde, na mesma transação, com a implementação ligada no `main`.

### Um arquivo por assunto

Dentro de cada pacote, cada assunto tem um trio de arquivos: a regra de transferir fica em `helpdesk/transfer.go`, a rota em `helpdesk/http/transfer_http.go` e os testes em `helpdesk/transfer_test.go`, em pacote externo (`helpdesk_test`). A consulta fica no arquivo do assunto que ela lê, como as correções em `correct.go`. Assunto novo ganha um novo trio, e um arquivo não reúne assuntos diferentes.

Ficam sem trio os arquivos sem rota ou que servem a todos os assuntos. Em `helpdesk`: `service.go` (o serviço e seus auxiliares), `errors.go` (os erros do pacote), `access.go` (quem vê e quem age no chamado), `inbound.go` (eventos recebidos do adaptador) e `events.go` (os eventos entregues pelo WebSocket). Em `helpdesk/http`: `errors_http.go` (as respostas de erro compartilhadas pelas rotas) e `routes.go` (o `Handler` e as rotas do módulo). Em `internal/testapi`, os auxiliares comuns dos testes; cada pacote de testes acrescenta os seus em `helpers_test.go`.

## Referências

- Whatsmeow: https://github.com/tulir/whatsmeow
- Documentação: https://pkg.go.dev/go.mau.fi/whatsmeow
