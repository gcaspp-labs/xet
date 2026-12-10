# Protótipo #792 — Gráficos Volume e Espera por hora no Dashboard

Branch `prototype/792`, a partir da `develop` (`6b68d72`), em 10/12/2026. Dados fictícios.
Cobre a #792 (filha da spec #789): os dois gráficos acima da tabela por atendente, dentro da
seção "No período", para supervisor e administrador, com os estados vazio e "Não se aplica ao
filtro". Não cobre a tela do atendente (é a #793).

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=792` — a barra do rodapé troca a versão (A/B/C), o período,
o estado e o perfil. Parâmetros diretos:

`?prototype=792&variant=A|B|C&periodo=hoje|7d|30d&estado=normal|filtro|vazio&perfil=admin|supervisor&tema=claro|escuro&aba=volume|espera&captura=1`

`captura=1` esconde a barra de controle. Capturas em 1440, só desktop (a altura acompanha o
conteúdo). No celular os gráficos empilham e a página não rola de lado, inclusive com o texto em
"Maior" (conferido a 390px, sem captura por a regra de capturas ser só desktop).

## As três versões

- **A · dois painéis lado a lado** — Volume e Espera em cartões separados, um ao lado do outro no
  desktop. Cada gráfico com seu título, descrição e legenda. No celular, empilham.
- **B · um painel, gráficos empilhados** — um cartão só, Volume em cima e Espera embaixo,
  separados por um divisor, na largura toda. É a recomendada: os 30 dias ficam legíveis (30 pares
  de barras cabem em 1120px, contra ~550px de cada painel na A) e os dois gráficos continuam
  visíveis de relance. No celular é o mesmo empilhamento da A.
- **C · um painel com abas** — um gráfico por vez, na largura toda, com abas Volume/Espera por
  hora. Economiza altura, mas esconde um dos gráficos atrás de um clique, contra a leitura "de
  relance" da spec.

## Desenho dos gráficos

- **Volume**: barras agrupadas, Entraram em `--accent` (o `primary`) e Saíram em `--ink-faint`,
  com legenda de quadradinho e palavra. Por dia em 7 dias, 30 dias e Datas; por hora em "Hoje".
- **Espera por hora**: barras de uma série em `--accent`, eixo em minutos no formato
  `formatAverageTime` do sistema, só as horas com chamado (7h às 18h nos dados fictícios).
- **Eixo de volume** com quatro intervalos arredondados (ex.: 0, 6, 12, 18, 24), linha de base e
  linhas de grade em `--line-soft`. **Eixo de espera** em minutos (0, 4, 8, 12, 16 min).
- Em 30 dias os rótulos de data aparecem a cada 5 dias, para não encavalar.
- A implementação **não precisa de biblioteca de gráficos**: as barras são CSS sobre os tokens,
  então atende a preferência da spec ("se o protótipo resolver com SVG próprio, melhor"). A
  decisão final de biblioteca fica com quem implementar, mas o protótipo mostra que dá sem.
- As barras têm `title` nativo com o valor de cada ponto (passar o mouse).

## Estados

- **Com dados**: 7 dias, 30 dias e "Hoje" (por hora); administrador (todos os setores) e
  supervisor (Suporte Sistemas, sem o filtro de setor).
- **Com filtro**: atendente Ana Paula Souza ativo; cada gráfico mostra "—", "Não se aplica ao
  filtro" e a explicação "Os gráficos são uma visão do setor. Atendente, módulo e canal não entram
  neles." O desenho some, o cabeçalho e a legenda continuam.
- **Vazio**: período de datas 01/11 a 02/11/2026; cada gráfico mostra o aviso de vazio — Volume:
  "Nenhum chamado no período. O gráfico aparece quando houver movimento."; Espera: "Nenhum
  chamado assumido no período. A espera aparece quando houver chamado."
- A seção **Agora** aparece recolhida no protótipo, porque o assunto aqui é "No período". As
  listas e os pendentes dela são da #793 e seguem como estão hoje.

## Capturas

Todas em 1440 de largura:

- `792-01-A-7d` — versão A, 7 dias, administrador.
- `792-02-B-7d` — versão B, 7 dias, administrador (recomendada).
- `792-03-C-7d` — versão C, 7 dias, administrador, aba Volume.
- `792-04-C-espera` — versão C, aba Espera por hora.
- `792-05-B-hoje` — versão B, período Hoje, volume por hora.
- `792-06-B-30d` — versão B, 30 dias (30 pares de barras, rótulos a cada 5 dias).
- `792-07-B-filtro` — versão B, filtro de atendente ativo, "Não se aplica ao filtro" nos dois.
- `792-08-B-vazio` — versão B, período sem chamado, avisos de vazio.
- `792-09-B-supervisor` — versão B, supervisor: sem filtro de setor e tabela só do setor.
- `792-10-B-escuro` — versão B, tema escuro.
