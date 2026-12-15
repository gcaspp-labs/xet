# Status no legado e envio individual em Atendimentos

Administrador e supervisor do setor acompanham, na lista de Atendimentos, a situação
de cada atendimento no lançamento do 4R e agem sem abrir a ficha: colocam na fila o
que ainda não foi enviado, tentam de novo o que deu erro, marcam o que já foi lançado
à mão, desfazem essa marcação e leem o motivo do erro. O atendente vê a coluna só nos
atendimentos que ele encerrou, e ali pode marcar **Lançado manualmente** e, em **Erro**,
**Tentar de novo**.

## Sub-features

- [jornada] Supervisor do setor vê a coluna **Status no legado**, a última da tabela e do cartão do celular, sem ordenação.
- [jornada] Os sete estados aparecem com o texto e o tom da ficha: **Não enviado**, **Na fila**, **Enviando**, **Lançado**, **Lançado manualmente**, **Erro** e **Não se aplica**. A célula fica numa linha só, com a etiqueta e o botão ⋯ quando há ação.
- [jornada] Em **Lançado** e **Lançado manualmente**, o número, a data e, no manual, quem marcou saem da célula e abrem no cartão **Lançamento no legado** ao passar o mouse, focar ou clicar na etiqueta; no celular, tocar na etiqueta mostra o detalhe embaixo. O detalhe fecha ao sair, ao clicar fora e com Esc.
- [jornada] **Lançado manualmente** aparece no menu ⋯ em **Não enviado** e em **Erro**, pede o número do 4R opcional, tira o chamado da esteira do robô e leva a linha ao sétimo estado com o dado da API; a recusa da API aparece como aviso na própria linha.
- [jornada] **Desfazer** aparece no menu ⋯ de **Lançado manualmente** para o supervisor do setor e o administrador e devolve a linha a **Não enviado**, sem lançamento.
- [jornada] **Colocar na fila** aparece no menu ⋯ só em **Não enviado** e leva a linha a **Na fila** com o dado da API, inclusive com a fila pausada.
- [jornada] **Tentar de novo** aparece no menu ⋯ só em **Erro**, leva a linha a **Na fila** e, com a fila pausada, mostra o aviso do `409` com o caminho Configurações › Sistema legado.
- [jornada] O motivo do erro abre pelo mouse, pelo foco de teclado e pelo clique, fecha ao sair, ao clicar fora e com Esc, e é lido pelo leitor de tela.
- [jornada] Ao rolar a lista, o cabeçalho fixo fica por cima da coluna **Status no legado**.
- [jornada] No celular os cartões mostram o estado e as ações no menu ⋯, o toque na etiqueta mostra o detalhe e o toque no **Erro** abre o motivo dentro do próprio cartão, que fecha com um segundo toque.
- [jornada] Clicar no status, no menu ou no cartão não abre a ficha; o resto da linha continua abrindo.
- [jornada] O administrador vê a coluna no setor do chamado; o atendente vê a coluna só nos chamados que ele encerrou, com **Lançado manualmente** no menu e, em **Erro**, **Tentar de novo**, sem **Colocar na fila** nem **Desfazer**; o Tentar de novo dele com a fila pausada mostra o mesmo aviso do `409`.
- [não coberto] A recusa de permissão na API para atendente e supervisor de outro setor está em testes de integração do backend, não nesta jornada.
- [não coberto] A atualização da linha depois do trabalho do robô usa o mesmo mecanismo da lista; a jornada recarrega a tela para ver o novo estado, porque não há consulta periódica nova.

## How to get to it

1. Entre como supervisor do setor, ou como administrador e escolha o setor no filtro.
2. Abra **Atendimentos** no menu Helpdesk.
3. Na última coluna, confira o estado de cada atendimento; em **Lançado** e **Lançado manualmente**, passe o mouse, foque ou clique na etiqueta para ver o número, a data e quem marcou.
4. Passe o mouse, foque pelo teclado ou clique no **Erro** para ler o motivo.
5. Abra o menu ⋯ para usar **Colocar na fila** no **Não enviado** e **Tentar de novo** no **Erro**.
6. Use **Lançado manualmente** no menu ⋯ do **Não enviado** ou do **Erro**, informe o número do 4R (opcional) e, se for supervisor ou administrador, use **Desfazer** no menu ⋯ da linha manual.
7. No celular, os mesmos estados e ações ficam no fim de cada cartão; tocar na etiqueta mostra o detalhe.

## Driving it

```bash
scripts/verify/scripts/drive.sh status-e-envio-individual-em-atendimentos
```

- Tabela: `getByRole('table').getByRole('columnheader', { name: 'Status no legado' })` e a linha pelo protocolo.
- Estados e ações: a etiqueta `getByRole('button', { name: 'Erro no lançamento no legado, ver motivo' })` ou `getByRole('button', { name: 'Lançado no legado, ver detalhes' })` (e a equivalente de **Lançado manualmente**), o botão `getByRole('button', { name: 'Ações do status no legado' })` e os itens `getByRole('menuitem', { name: 'Colocar na fila' | 'Tentar de novo' | 'Lançado manualmente' | 'Desfazer' })`.
- Detalhe: `[data-detail-card]` no cartão flutuante do computador e `[data-inline-detail]` no bloco do celular.
- Janelas: o diálogo `getByRole('dialog')`, com o número em `getByLabel('Número no 4R (opcional)')` e o envio em **Marcar como lançado** ou **Voltar para Não enviado**.
- Motivo: `getByText('Motivo do erro')` no cartão flutuante do computador ou dentro do cartão do celular.
- Celular: `getByRole('list', { name: 'Atendimentos' })` com os cartões.
- Robô: `POST http://127.0.0.1:28090/internal/legacy/next` e `/results` com `Authorization: Bearer xet-e2e-robot-token`, o mesmo token do `launch.sh` e de `internal/testapi`.

## Gotchas

- O robô só entrega um lançamento com o de-para completo (órgão, setor, módulo e usuário); a jornada configura os quatro antes de reservar.
- Para **Enviando**, o robô reserva e a jornada não devolve o resultado; para **Lançado** e **Erro**, devolve o resultado da reserva.
- A pausa da fila nasce de uma falha real: a jornada reserva o chamado que voltou do **Tentar de novo** e reporta `login_refused`; com a pausa, o próximo **Tentar de novo** recebe `409` e a linha não muda.
- O **Lançado manualmente** e o **Desfazer** não dependem da pausa nem do robô: a jornada marca, confere a linha `manual` em `legacy_launches`, desfaz e marca de novo com a fila pausada.
- O chamado cancelado é o **Não se aplica**; ele não entra na fila e não oferece ação.
- O menu ⋯ fecha com animação; a jornada espera `getByRole('menu')` sumir antes de abrir o próximo.
- Ao rolar, o cabeçalho fixo fica por cima da coluna **Status no legado**; a jornada reduz a janela e confere com `elementFromPoint`.
- A lista não consulta o servidor periodicamente; depois de uma mudança feita pelo robô, a jornada recarrega a página para ver o estado novo.
- Em `drive.sh all`, outros lançamentos podem estar na fila do robô; a jornada confere o protocolo de cada reserva antes de responder.

## Estado final observável

- **Tela:** a coluna com os sete estados, o aviso da pausa depois do **Tentar de novo**, **Na fila** no que foi colocado na fila com a pausa ligada e **Lançado manualmente** no que foi marcado com o número.
- **`legacy_launches`:** o chamado enviado com `pending` e sem reserva, o lançado com `launched` e o número `458721`, o de erro com `failed` e motivo em português, o marcado com `manual` e o número `4788` (quem marcou preenchido), e o que voltou do **Tentar de novo** reservado pelo robô na pausa.
- **`legacy_launch_settings`:** `paused = true` com o motivo da falha de login.
- **`tickets`:** um `closed`/`resolved` para cada estado aplicável e um `closed`/`cancelled` no **Não se aplica**.
