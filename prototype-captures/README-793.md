# Protótipo #793 — Dashboard do atendente

Branch `prototype/793`, a partir da `develop` (`84cc6c8`), em 10/12/2026. Dados fictícios.
Cobre a #793, filha da spec #789: a tela inicial do atendente com as listas ao vivo **Fila**,
**Em atendimento** e **Pendentes** do próprio setor, sem filtros, sem "No período", sem números,
sem gráficos e sem a tabela por atendente. A tela de supervisor e administrador não muda aqui
(é a #792, já aprovada e liberada).

**Três versões da disposição**, sem escolha ainda.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=793` — a barra do rodapé troca a versão, o estado, o tema e o
tamanho do texto. Parâmetros diretos:

`?prototype=793&variante=A|B|C&estado=normal|vazio&tema=claro|escuro&texto=normal|maior&aba=fila|atendimento|pendentes&captura=1`

`captura=1` esconde a barra de controle e deixa a página crescer, para a captura inteira. As
capturas de computador usam 1440; as de celular, 390 com o texto "Maior", porque o aceite da
#793 pede a tela legível no celular nesse tamanho (a exceção à regra de captura só no
computador, como na #792).

## As três versões

- **A · Fila e Em atendimento lado a lado, Pendentes na faixa inteira embaixo.** A mesma
  disposição da seção "Agora" de hoje, sem o cabeçalho de seção e sem os filtros. Os dois
  cartões de cima ficam com a mesma altura (5 linhas + paginação).
- **B · Em atendimento primeiro, na faixa inteira.** "Quem está com o quê" ganha a primeira
  linha da tela, com a coluna Responsável e o tempo desde que assumiu; Fila e Pendentes ficam
  lado a lado embaixo. O Pendentes fica estreito e por isso perde o órgão na linha de baixo do
  contato (só nome e protocolo), com o motivo ocupando o meio.
- **C · Uma lista de cada vez, em abas com a contagem.** As abas Fila (7), Em atendimento (6) e
  Pendentes (6) no lugar dos títulos dos cartões; abaixo, a lista escolhida na largura inteira,
  com o cabeçalho de colunas. No celular a aba do meio vira "Atendimento" para as três caberem
  com o texto "Maior".

## Desenho comum às três

- **Topbar:** título "Dashboard" e o nome do setor no breadcrumb ("Suporte Sistemas"), sem
  filtro. É o único lugar que diz de que setor são as listas.
- **Contagem nos títulos** (Fila (7), Em atendimento (6), Pendentes (6)), como hoje. Nada de
  número de desempenho.
- **Fila:** contato, protocolo e órgão; à direita o tempo na fila e o botão **Assumir**, com as
  mesmas regras de Chamados, mais o **×** de cancelar da fila, que o supervisor já tem aqui.
  O mais recente primeiro, como hoje, e paginação de 5 em 5.
- **Em atendimento:** o setor inteiro, com o responsável ou a pílula **Você** e há quanto tempo
  está em atendimento. Clicar abre `/chamados/:id`; num chamado de outro responsável a tela
  abre só para leitura. Paginação de 5 em 5.
- **Pendentes:** contagem, "Ver todos" para a aba Pendentes de Chamados, e os parados há mais
  tempo primeiro, com motivo e tempo parado.
- **Celular:** abaixo de 768px as tabelas viram blocos empilhados (nome e ação na primeira
  linha, tempo · protocolo · órgão na segunda; no Pendentes o motivo na terceira), sem rolagem
  horizontal. A partir de 768px as listas voltam a ser tabela, e as duas colunas da A só entram
  a partir de 1280px, onde o nome do contato cabe inteiro.
- **Ao vivo:** a linha do rodapé "Ao vivo. As listas se atualizam sozinhas quando um chamado
  muda."

## Estados

`estado=normal` com dados fictícios e `estado=vazio` com as três listas vazias (os três
EmptyState). `tema=claro|escuro` e `texto=normal|maior` mostram claro/escuro e o tamanho de
texto do sistema.

## Capturas

| Arquivo | O que mostra |
| --- | --- |
| `793-01-A-normal.png` | A, 1440, com chamados |
| `793-02-B-normal.png` | B, 1440, com chamados |
| `793-03-C-normal.png` | C na aba Fila, 1440 |
| `793-04-C-atendimento.png` | C na aba Em atendimento, 1440 |
| `793-05-A-vazio.png` | A, 1440, listas vazias |
| `793-06-B-vazio.png` | B, 1440, listas vazias |
| `793-07-C-vazio.png` | C, 1440, listas vazias |
| `793-08-A-celular-maior.png` | A, 390, texto Maior |
| `793-09-B-celular-maior.png` | B, 390, texto Maior |
| `793-10-C-celular-maior.png` | C, 390, texto Maior |
| `793-11-A-escuro.png` | A, 1440, tema escuro |

## O que não está aqui

- A tela de supervisor e administrador com os gráficos (#792, já aprovada) e a tabela de
  números: ficam como estão.
- A conversa do chamado aberta pela linha, e a leitura sem poder responder: são da tela
  Chamados e não mudam.
- O item Dashboard no menu para o atendente e o `/` levando ao Dashboard: são da
  implementação, não do desenho.
