# Protótipo #927 — card do Histórico e janela Visualizar

Branch `prototype/927`, a partir da `develop`, em 16/12/2026. Dados fictícios.
Cobre a #927 (filha da spec #925): o card novo do Histórico (só encerrados resolvidos, sem o
chamado atual, com o botão Visualizar) e a janela Visualizar só de leitura. Uma versão só
(proposta), sem mudanças no restante do app.

## O card do Histórico

Vale no painel da direita de Chamados (aba Histórico) e nas listas Do contato e Do órgão da aba
Histórico da ficha (`/atendimentos/:id`):

- linha 1: protocolo (`mono-num`) + pílula **Encerrado** + botão **Visualizar** (ícone de olho,
  `ghost`, 32×32) no canto direito, com tooltip "Visualizar chamado" e nome acessível
  "Visualizar chamado &lt;protocolo&gt;";
- Setor em `caption`, com a etiqueta de telefone **Avulso** ao lado quando o chamado veio por
  telefone;
- Assunto em `body-strong`, em até 2 linhas;
- Resolução em `body-sm` e `ink-soft`, cortada em 2 linhas;
- quando há busca, o trecho do achado (`MatchLine`) continua logo abaixo, com origem e destaque;
- rodapé alinhado à direita: **responsável · data/hora**, nessa ordem. Usei a data/hora do
  **encerramento** (não a da chegada), porque a lista agora só tem encerrados resolvidos;
  "Sem responsável" quando não há;
- sem órgão, município e sem o rótulo "Este chamado"; o protocolo não é mais link.

Sem busca e sem nenhum encerrado com resolução, a aba Histórico do painel mostra um vazio com o
ícone de histórico e "Primeiro chamado deste contato. O histórico começa aqui." no lugar da
lista. Com busca sem resultado, continua "Nenhum chamado com “termo”", a explicação e o botão
"Limpar busca". A contagem "N chamados com “termo”" e o "Carregar mais" seguem iguais.

Na ficha, o card novo e o Visualizar valem nas listas Do contato e Do órgão; a lista vazia
mantém "Nenhum chamado no histórico." O botão "Ver os N chamados" continua com o N do histórico
completo e abre a janela **Histórico** (tabela) como está hoje, com "Este chamado".

## A janela Visualizar

Dialog por cima da tela, sem trocar a rota, que reaproveita o conteúdo da ficha só de leitura
de Atendimentos:

- cabeçalho: nome do contato, pílula da situação (Encerrado ou Em atendimento) e, embaixo,
  protocolo · setor (e a etiqueta Avulso, quando houver). O X fica no canto direito;
- no computador, 1120px de largura e 860px de altura no máximo. Duas colunas:
  - **esquerda:** a conversa (balões recebidos e enviados e os registros do sistema, como na
    ficha só de leitura), com o rodapé fixo "Só leitura. Encerrado em … por …";
  - **direita:** "Detalhes do encerramento" com o lançamento no legado (lançado ou lançado
    manualmente), os campos da ficha (Protocolo, Situação, Canal, Setor, Contato, Órgão,
    Responsável, Chegada, Assumido em, Encerrado em, Assunto, Resolução, Módulos, Início e Fim)
    e o Histórico de alterações (correções), com rolagem própria;
- sem caixa de envio e sem nenhuma ação de enviar, editar, excluir, reagir, encerrar ou
  corrigir: o único botão é o X/Fechar;
- chamado de atendimento avulso: no lugar da conversa, o mesmo vazio "Atendimento avulso, sem
  conversa" da ficha;
- chamado em andamento (para a aba Em atendimento do #928): a mesma janela, mais estreita
  (760px), só com a conversa e o rodapé "Só leitura. Em atendimento com …", sem os dados de
  encerramento;
- no celular (abaixo de 768px) ocupa a tela inteira;
- fecha pelo X, por Esc e por clique fora; ao fechar, o foco volta ao botão Visualizar que a
  abriu e a tela de origem fica na mesma posição e na mesma rolagem (conferido no Playwright).

No painel de Chamados ainda aparecem as abas de hoje (Fila, Pendentes, Assuntos, Histórico),
porque a troca de Assuntos por Em atendimento é da #928; essa aba vai usar a mesma janela.

## Cenas e parâmetros

`http://localhost:5473/?prototype=927` (ou pelo Tailscale, com o endereço abaixo).
A barra flutuante troca de cena; as setas do teclado também. `captura=1` esconde a barra.

- `cena=chamados` (padrão): Chamados com a aba Histórico e o card novo
- `cena=busca`: busca por "cadastro" (contagem, trecho do achado e destaque)
- `cena=vazio`: contato sem nenhum encerrado resolvido
- `cena=janela`: janela Visualizar de um chamado encerrado
- `cena=avulso`: janela de um atendimento avulso
- `cena=andamento`: janela de um chamado em andamento
- `cena=ficha`: aba Histórico da ficha (Do contato e Do órgão)
- `cena=ficha-historico`: janela Histórico completa (tabela), inalterada
- `tema=claro|escuro`

Links ao vivo (troque a cena):

- Chamados: http://gc-11.tail9dcef6.ts.net:5473/?prototype=927&cena=chamados
- Janela de encerrado: http://gc-11.tail9dcef6.ts.net:5473/?prototype=927&cena=janela
- Janela de andamento: http://gc-11.tail9dcef6.ts.net:5473/?prototype=927&cena=andamento
- Ficha: http://gc-11.tail9dcef6.ts.net:5473/?prototype=927&cena=ficha

## Como rodar

```bash
make dev-restart
```

## Capturas (computador, 1440×1000)

- `927-01-chamados-historico.png` — Chamados com a aba Histórico e os cards novos
- `927-02-chamados-busca.png` — busca com contagem e trecho do achado destacado
- `927-03-chamados-sem-resultado.png` — busca sem resultado e Limpar busca
- `927-04-chamados-sem-historico.png` — "Primeiro chamado deste contato…"
- `927-05-janela-encerrado.png` — janela Visualizar de um encerrado (conversa + detalhes)
- `927-06-janela-avulso.png` — janela de um atendimento avulso
- `927-07-janela-andamento.png` — janela de um chamado em andamento (só conversa)
- `927-08-ficha-historico.png` — ficha com a aba Histórico (Do contato)
- `927-09-ficha-historico-completo.png` — janela Histórico completa, inalterada
- `927-10-tooltip-visualizar.png` — tooltip do botão Visualizar
- `927-11-janela-encerrado-escuro.png` — tema escuro da janela
- `927-12-ficha-do-orgao.png` — ficha com Do órgão e "Ver os N chamados"

Para gerar de novo: `cd frontend && node shot927.mjs ../prototype-captures`.
