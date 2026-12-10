# Protótipo #793 — Dashboard do atendente

Branch `prototype/793`, a partir da `develop` (`84cc6c8`), em 10/12/2026. Dados fictícios.
Cobre a #793, filha da spec #789: a tela inicial do atendente com as listas ao vivo **Fila**,
**Em atendimento** e **Pendentes** do próprio setor, sem filtros, sem "No período", sem números,
sem gráficos e sem a tabela por atendente. A tela de supervisor e administrador não muda aqui
(é a #792, já aprovada e liberada).

**Versão aprovada por Laboratório em 10/12/2026: C**, uma lista de cada vez, em abas com a
contagem. A branch guarda só ela.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=793` — a barra do rodapé troca o estado, o tema e o tamanho
do texto; as abas trocam a lista. Parâmetros diretos:

`?prototype=793&estado=normal|vazio&tema=claro|escuro&texto=normal|maior&aba=fila|atendimento|pendentes&captura=1`

`captura=1` esconde a barra de controle e deixa a página crescer, para a captura inteira. As
capturas de computador usam 1440; as de celular, 390 com o texto "Maior", porque o aceite da
#793 pede a tela legível no celular nesse tamanho (a exceção à regra de captura só no
computador, como na #792).

## A versão C

- **Abas com a contagem.** Fila (7), Em atendimento (6) e Pendentes (6) no lugar dos títulos
  dos cartões; abaixo, a lista escolhida na largura inteira, com o cabeçalho de colunas. No
  celular a aba do meio vira "Atendimento" para as três caberem com o texto "Maior".
- **Fila:** contato, protocolo e órgão; à direita o tempo na fila e o botão **Assumir**, com as
  mesmas regras de Chamados, mais o **×** de cancelar da fila, que o supervisor já tem aqui.
  O mais recente primeiro, como hoje, e paginação de 5 em 5.
- **Em atendimento:** o setor inteiro, com o responsável ou a pílula **Você** e há quanto tempo
  está em atendimento. Clicar abre `/chamados/:id`; num chamado de outro responsável a tela
  abre só para leitura. Paginação de 5 em 5.
- **Pendentes:** os parados há mais tempo primeiro, com motivo e tempo parado, e "Ver todos os
  pendentes em Chamados", que abre Chamados na aba Pendentes.
- **Topbar:** título "Dashboard" e o nome do setor no breadcrumb ("Suporte Sistemas"), sem
  filtro. É o único lugar que diz de que setor são as listas.
- **Celular:** abaixo de 768px as tabelas viram blocos empilhados (nome e ação na primeira
  linha, tempo · protocolo · órgão na segunda; no Pendentes o motivo na terceira), sem rolagem
  horizontal.
- **Ao vivo:** a linha do rodapé "Ao vivo. As listas se atualizam sozinhas quando um chamado
  muda."

## Estados

`estado=normal` com dados fictícios e `estado=vazio` com as três listas vazias (os três
EmptyState). `tema=claro|escuro` e `texto=normal|maior` mostram claro/escuro e o tamanho de
texto do sistema.

## Capturas

| Arquivo | O que mostra |
| --- | --- |
| `793-01-C-fila.png` | C na aba Fila, 1440 |
| `793-02-C-atendimento.png` | C na aba Em atendimento, 1440 |
| `793-03-C-pendentes.png` | C na aba Pendentes, 1440 |
| `793-04-C-vazio.png` | C, 1440, listas vazias |
| `793-05-C-escuro.png` | C na aba Fila, 1440, tema escuro |
| `793-06-C-celular-maior.png` | C na aba Fila, 390, texto Maior |
| `793-07-C-celular-atendimento.png` | C na aba Atendimento, 390, texto Maior |

## O que não está aqui

- A tela de supervisor e administrador com os gráficos (#792, já aprovada) e a tabela de
  números: ficam como estão.
- A conversa do chamado aberta pela linha, e a leitura sem poder responder: são da tela
  Chamados e não mudam.
- O item Dashboard no menu para o atendente e o `/` levando ao Dashboard: são da
  implementação, não do desenho.
