# Status no legado e envio individual em Atendimentos

Administrador e supervisor do setor acompanham, na lista de Atendimentos, a situação
de cada atendimento no lançamento do 4R e agem sem abrir a ficha: colocam na fila o
que ainda não foi enviado, tentam de novo o que deu erro, marcam o que já foi lançado
à mão, desfazem essa marcação e leem o motivo do erro. O atendente vê a coluna só nos
atendimentos que ele encerrou, e ali pode marcar **Lançado manualmente** e, em **Erro**,
**Tentar de novo**.

## Sub-features

- [jornada] Supervisor do setor vê a coluna **Status no legado**, a última da tabela e do cartão do celular, sem ordenação.
- [jornada] Os sete estados aparecem com o texto e o tom da ficha: **Não enviado**, **Na fila**, **Enviando**, **Lançado** (com o número e a data), **Lançado manualmente** (com o número quando há, quem marcou e a data), **Erro** e **Não se aplica**.
- [jornada] **Lançado manualmente** aparece em **Não enviado** e em **Erro**, pede o número do 4R opcional, tira o chamado da esteira do robô e leva a linha ao sétimo estado com o dado da API; a recusa da API aparece como aviso na própria linha.
- [jornada] **Desfazer** aparece em **Lançado manualmente** para o supervisor do setor e o administrador e devolve a linha a **Não enviado**, sem lançamento.
- [jornada] **Colocar na fila** aparece só em **Não enviado** e leva a linha a **Na fila** com o dado da API, inclusive com a fila pausada.
- [jornada] **Tentar de novo** aparece só em **Erro**, leva a linha a **Na fila** e, com a fila pausada, mostra o aviso do `409` com o caminho Configurações › Sistema legado.
- [jornada] O motivo do erro abre pelo mouse, pelo foco de teclado e pelo clique, fecha ao sair, ao clicar fora e com Esc, e é lido pelo leitor de tela.
- [jornada] No celular os cartões mostram o estado e as ações, e o clique no **Erro** abre o motivo dentro do próprio cartão.
- [jornada] Clicar no status, no botão ou no cartão não abre a ficha; o resto da linha continua abrindo.
- [jornada] O administrador vê a coluna no setor do chamado; o atendente vê a coluna só nos chamados que ele encerrou, com a ação **Lançado manualmente** e, em **Erro**, **Tentar de novo**, sem **Colocar na fila** nem **Desfazer**; o Tentar de novo dele com a fila pausada mostra o mesmo aviso do `409`.
- [não coberto] A recusa de permissão na API para atendente e supervisor de outro setor está em testes de integração do backend, não nesta jornada.
- [não coberto] A atualização da linha depois do trabalho do robô usa o mesmo mecanismo da lista; a jornada recarrega a tela para ver o novo estado, porque não há consulta periódica nova.

## How to get to it

1. Entre como supervisor do setor, ou como administrador e escolha o setor no filtro.
2. Abra **Atendimentos** no menu Helpdesk.
3. Na última coluna, confira o estado de cada atendimento.
4. Passe o mouse, foque pelo teclado ou clique no **Erro** para ler o motivo.
5. Use **Colocar na fila** no **Não enviado** e **Tentar de novo** no **Erro**.
6. Use **Lançado manualmente** no **Não enviado** ou no **Erro**, informe o número do 4R (opcional) e, se for supervisor ou administrador, use **Desfazer** na linha manual.
7. No celular, os mesmos estados e ações ficam no fim de cada cartão.

## Driving it

```bash
scripts/verify/scripts/drive.sh status-e-envio-individual-em-atendimentos
```

- Tabela: `getByRole('table').getByRole('columnheader', { name: 'Status no legado' })` e a linha pelo protocolo.
- Estados e ações: `getByRole('button', { name: 'Colocar na fila' })`, `getByRole('button', { name: 'Tentar de novo' })`, `getByRole('button', { name: 'Lançado manualmente' })`, `getByRole('button', { name: 'Desfazer' })` e `getByRole('button', { name: 'Erro no lançamento no legado, ver motivo' })`.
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
- A lista não consulta o servidor periodicamente; depois de uma mudança feita pelo robô, a jornada recarrega a página para ver o estado novo.
- Em `drive.sh all`, outros lançamentos podem estar na fila do robô; a jornada confere o protocolo de cada reserva antes de responder.

## Estado final observável

- **Tela:** a coluna com os sete estados, o aviso da pausa depois do **Tentar de novo**, **Na fila** no que foi colocado na fila com a pausa ligada e **Lançado manualmente** no que foi marcado com o número.
- **`legacy_launches`:** o chamado enviado com `pending` e sem reserva, o lançado com `launched` e o número `458721`, o de erro com `failed` e motivo em português, o marcado com `manual` e o número `4788` (quem marcou preenchido), e o que voltou do **Tentar de novo** reservado pelo robô na pausa.
- **`legacy_launch_settings`:** `paused = true` com o motivo da falha de login.
- **`tickets`:** um `closed`/`resolved` para cada estado aplicável e um `closed`/`cancelled` no **Não se aplica**.
