# Protótipo #728 — Status no legado e envio individual na lista de Atendimentos (spec #722)

Branch `prototype/728`, a partir da `main` (`237cc51`), em 08/12/2026. Dados fictícios.
Ajuste da lista existente, então uma proposta só: a coluna **Status no legado** com as ações de
envio individual, para administrador e supervisor do setor; o atendente continua com a lista de hoje.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5728
```

`http://localhost:5728/atendimentos?prototype=728` e use a barra do rodapé. Parâmetros diretos:

`?prototype=728&perfil=admin|supervisor|atendente&pausado=0|1&tema=claro|escuro&captura=1`

`pausado=1` faz o **Tentar de novo** receber o `409` da fila pausada. `captura=1` esconde a barra
de controle.

Nas capturas o computador é **1620x1000** (a tabela de dez colunas cabe inteira) e o celular
390x1000.

## A coluna

Última coluna, depois de Situação, sem ordenação (como Módulos). Os seis estados usam o texto e o
tom da faixa da ficha (#421) e o Pill do design system:

| Estado | Pill | Ação |
| --- | --- | --- |
| Não enviado | neutro | **Colocar na fila** |
| Na fila | neutro | — |
| Enviando | atenção (amarelo) | — |
| Lançado | sucesso | — (número e data embaixo) |
| Erro | perigo | **Tentar de novo** |
| Não se aplica | neutro | — |

"Não enviado", "Na fila" e "Não se aplica" são neutros porque são o mesmo "sem lançamento" da
faixa da ficha; o que separa é a palavra. "Enviando" ganha o amarelo porque é o único estado
transitório — o robô está com a reserva agora.

**Largura.** As nove colunas de hoje já ocupavam toda a largura de conteúdo (1180) na janela de
1440; a décima não cabe em nenhuma janela com o limite atual. Por isso a lista de Atendimentos
passa a usar a largura da janela, como a tela Chamados: com as dez colunas ela cabe inteira a
partir de **1620px**. Abaixo disso a tabela rola na horizontal, como hoje ela já rola abaixo de
1440.

## As ações

As duas ações ficam na própria célula, embaixo do estado, sem abrir a ficha: `Colocar na fila`
(`ListPlus`) e `Tentar de novo` (`RotateCcw`, o mesmo da ficha). O clique não dispara o link da
linha — as ações ficam por cima dele (`relative z-10`), e o resto da linha continua abrindo a ficha.

- **Colocar na fila** só em Não enviado; depois do clique a linha passa a **Na fila**, com o dado
  "vindo da API". Funciona com a fila pausada: o trabalho espera a retomada (`728-06`).
- **Tentar de novo** só em Erro; sem pausa, a linha vai para **Na fila**. Com a fila pausada, nada
  muda e um aviso entra embaixo da linha, com a mensagem do `409` e o caminho Configurações ›
  Sistema legado (`728-04`). O aviso é desta linha e some na próxima ação; não é um aviso global,
  porque o `409` é a resposta daquele envio. O caminho fica em texto, sem link, porque supervisor
  não abre Configurações.

## O motivo do erro

- **Computador**: cartão flutuante ancorado embaixo da célula, com "Motivo do erro" e o texto em
  português. Abre ao passar o mouse, ao focar pelo teclado (Tab), ao clicar e fecha ao sair, ao
  clicar fora, ao rolar (acompanhando a linha) e com Esc (`728-02` mouse, `728-03` teclado). Fica em
  portal, então a rolagem da tabela não corta o cartão.
- **Celular**: o toque no Erro abre o motivo **dentro do próprio cartão**, em bloco vermelho claro
  logo abaixo das ações, sem cobrir os cartões vizinhos (`728-12`).
- **Leitor de tela**: o motivo fica sempre no DOM, ligado ao botão do estado por
  `aria-describedby`, e o botão diz se está aberto (`aria-expanded`). O cartão visual é só para
  quem enxerga.

## Permissões na tela

- **Administrador**: dez colunas (com Setor) e as ações (`728-01`).
- **Supervisor do setor**: nove colunas (sem Setor) com a coluna e as ações (`728-07`).
- **Atendente**: a lista de hoje, sem coluna, sem ação e sem detalhe (`728-08`), mesmo que a API
  devolvesse o bloco — a tela não o usa.

## Capturas

Computador (1620x1000, claro):

- `728-01-lista-desktop` — a lista com os seis estados, administrador.
- `728-02-cartao-motivo` — motivo do erro aberto pelo mouse.
- `728-03-cartao-motivo-teclado` — motivo aberto pelo foco do teclado.
- `728-04-fila-pausada` — Tentar de novo recusado, aviso do 409 embaixo da linha.
- `728-05-colocado-na-fila` — Não enviado depois do clique, Na fila.
- `728-06-colocado-na-fila-pausado` — Colocar na fila com a fila pausada.
- `728-07-supervisor` — supervisor: sem Setor, com a coluna.
- `728-08-atendente` — atendente: sem coluna.
- `728-09-escuro` — tema escuro.
- `728-10-cartao-motivo-escuro` — motivo no tema escuro.

Celular (390x1000):

- `728-11-cartoes-celular` — cartões com o estado e as ações.
- `728-12-cartao-motivo-celular` — toque no Erro abre o motivo dentro do cartão.
- `728-13-cartoes-fila-pausada` — aviso da fila pausada no cartão.
- `728-14-cartoes-atendente` — atendente no celular, sem estado nem ação.

As capturas foram feitas com `frontend/shot728.mjs` (Playwright).
