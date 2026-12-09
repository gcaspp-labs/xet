# Protótipo #770 — Sistema legado nos três perfis, filtro e Lançado manualmente

Branch `prototype/770`, a partir da `develop` (`435af75`), em 09/12/2026. Dados fictícios.
Cobre num protótipo só a #770, a #771 e a #773, da spec #765:

- **#770** — tela Configurações › Sistema legado nos três perfis, filtro de usuário (quem
  encerrou) e a ação **Lançado manualmente** na lista de erros.
- **#771** — sétimo estado **Lançado manualmente** na coluna Status no legado da listagem de
  Atendimentos, com número do 4R opcional e Desfazer.
- **#773** — **Lançar em lote** e **Andamento** lado a lado no desktop; no celular continuam
  empilhados (o protótipo é só desktop).

**Versão aprovada por Laboratório: C · um painel com divisor** (09/12/2026). O protótipo ficou
só com ela.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=770` — a barra do rodapé troca o perfil
(Atendente/Supervisor/Administrador), a tela (Sistema legado/Atendimentos) e o tema.
Parâmetros diretos:

`?prototype=770&perfil=atendente|supervisor|admin&tela=legado|atendimentos&tema=claro|escuro&filtro=todos|ana|carlos|juliana|marcos|renata&pausado=1&recusa=1&janela=manual|desfazer&captura=1`

`captura=1` esconde a barra de controle. Capturas em **1440x1400** (Sistema legado) e
**1440x1250** (Atendimentos), só desktop.

## Layout aprovado (C)

Um único cartão **Lançamento no 4R**, com o filtro **Quem encerrou** no cabeçalho e
**Lançar em lote** e **Andamento** lado a lado, separados por um divisor. Os **Lançamentos com
erro** ficam num cartão embaixo. O filtro vale para a contagem, o lote, o Andamento e os erros.

Ponto de quebra do lado a lado: `lg` (1024px de janela); abaixo disso tudo empilha.

## Os três perfis

- **Atendente**: só os chamados que ele encerrou. Sem filtro de usuário (o cabeçalho mostra
  **Meus chamados**). Sem Lançamento automático, sem alerta de pausa e sem Retomar lançamentos.
  Na lista de erros, sem **Tentar de novo**, só **Lançado manualmente**.
- **Supervisor**: os chamados do setor (Suporte Sistemas no fictício) e o filtro com os usuários
  do setor. Sem Lançamento automático, sem pausa e sem Retomar. **Tentar de novo** e **Lançado
  manualmente** nos erros.
- **Administrador**: todos os usuários, filtro com todos e padrão Todos. Vê a chave do automático,
  o alerta de pausa (com `pausado=1`) e o Retomar.

Em todos, o filtro recorta a contagem do lote, o lote, o Andamento e os erros. O texto de alcance
fica embaixo do título da tela.

## Lançado manualmente

- Na lista de erros, **Lançado manualmente** fica ao lado de **Tentar de novo** (para supervisor e
  administrador) e é a única ação do atendente.
- A janela pede o **número no 4R (opcional)** e avisa que o chamado sai da esteira do robô, não é
  lançado de novo e passa a contar como Lançado no Andamento.
- Depois de marcar, o erro sai da lista e o Andamento soma em **Lançado**; um toast confirma.
- Na listagem de Atendimentos, o estado mostra o número (quando há), quem marcou e a data.
  **Desfazer** aparece só para o supervisor do setor e o administrador; a janela avisa que o
  chamado volta para **Não enviado**.
- O atendente vê a coluna Status no legado só nos chamados que ele encerrou, e só com a ação
  **Lançado manualmente** (sem Colocar na fila e sem Tentar de novo).
- Recusa da API (`recusa=1`): o aviso fica na própria linha e a linha passa a mostrar a situação
  que voltou (Lançado, com número e data).

## "Na fila"

No Andamento, a métrica "A lançar" vira **Na fila**, a barra, o rótulo de acessibilidade e o texto
do alerta de pausa acompanham. **Lançado** inclui os marcados como **Lançado manualmente**.

## Escolhas deste protótipo (para a implementação)

- O protótipo aplica a mesma janela de Lançado manualmente na lista de erros e na listagem; é o
  mesmo componente, sem variação por tela, como pede a #771.
- A coluna Status no legado usa o tom `success` para Lançado manualmente, como Lançado; a palavra
  é que distingue. O número, quem marcou e a data vão em duas linhas de `caption` embaixo do pill.
- A listagem fictícia mostra Setor para o administrador e omite a coluna **Módulos** para caber em
  1440; a tabela real tem dez colunas (com Módulos) e a largura da listagem fica como a decisão da
  #728. A coluna nova não ordena.
- No celular os cartões empilham e o status da listagem vira o mesmo bloco dentro do cartão, como
  hoje; as capturas são só desktop.

## Capturas

Sistema legado (1440x1400):

- `770-01-C-atendente` — atendente: sem automático, sem pausa, Meus chamados, erros sem Tentar de novo.
- `770-02-C-supervisor` — supervisor: filtro do setor, Tentar de novo e Lançado manualmente.
- `770-03-C-admin` — administrador: todos os usuários.
- `770-04-C-admin-filtro-ana` — filtro em Ana Paula Souza recortando contagem, Andamento e erros.
- `770-05-C-admin-pausado` — alerta de pausa (só administrador) com "continua Na fila".
- `770-06-C-admin-janela-manual` — a janela de Lançado manualmente aberta pela lista de erros.
- `770-07-C-admin-escuro` — tema escuro.
- `770-08-C-admin-manual-na-lista` — depois de marcar Lançado manualmente: erro sai da lista e Andamento soma em Lançado.

Atendimentos (1440x1250):

- `770-09-C-atendimentos-admin` — administrador: sétimo estado e ações no Status no legado.
- `770-10-C-atendimentos-atendente` — atendente: coluna só nos chamados dele, só Lançado manualmente, sem Desfazer.
- `770-11-C-atendimentos-janela-manual` — janela com o número do 4R opcional.
- `770-12-C-atendimentos-manual-feito` — a linha depois de marcar, com número, quem marcou, data e Desfazer.
- `770-13-C-atendimentos-janela-desfazer` — janela de Desfazer.
- `770-14-C-atendimentos-recusa` — recusa da API na própria linha, com a situação atualizada.
