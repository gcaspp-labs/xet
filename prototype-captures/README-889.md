# Protótipo #889 — Fotos: fechar, agrupar, navegar e baixar

Protótipo único da spec #887, cobrindo as três issues: **#889** (foto ampliada: fechar com
botão visível, fundo escuro e voltar do aparelho), **#890** (fotos consecutivas agrupadas no
estilo WhatsApp e navegação entre as fotos do chamado) e **#891** (pílula Baixar na foto
ampliada da conversa). Descartável, fora da develop.

- Branch: `prototype/889`, a partir da `develop`.
- Arquivo: `frontend/src/pages/Prototype889.tsx`, montado por `?prototype=889` no `App.tsx`.
- Ao vivo (computador e celular): `http://gc-11.tail9dcef6.ts.net:5473/?prototype=889`
- Local: `http://localhost:5473/?prototype=889`
- Dados fictícios (o repositório é público). Versão única (ajuste das telas existentes), com cenas
  trocadas pela barra flutuante ou pelas setas do teclado.
- Parâmetros: `&cena=conversa|grupos|excecoes|envio|visualizador|perfil|ficha`,
  `&tema=claro|escuro`, `&contraste=alto`, `&modo=celular&moldura=celular` (prévia de 390 px no
  computador), `&foto=<n>` (abre o visualizador na n-ésima foto), `&captura=1` (esconde a barra).
- No celular de verdade (ou em janela menor que 760 px), a tela já usa o layout de celular.

## O que vale

### Foto ampliada (conversa e perfil)

- **Fechamento claro em todos os lugares:** botão **Voltar** (seta + palavra, pílula com borda e
  fundo translúcido sobre o véu) no canto superior esquerdo, **X** no canto superior direito.
  Fecham também: **Esc**, clique/toque na **área escura fora da foto** e, no celular, o **voltar do
  aparelho** (histórico). Fechar mantém a tela de origem, a rolagem e o foco de onde abriu. O véu
  usa o token `--overlay` em duas camadas com desfoque leve, para a área fora da foto ficar escura
  de fato (o texto da tela de trás não compete com os controles).
- **Barra superior:** no computador, Voltar à esquerda; **contador** "2 de 7" no centro;
  ferramentas à direita (zoom %, −, +, Ajustar à tela, Abrir original em nova guia e X). No
  celular, linha de cima com Voltar e X; linha de baixo com o contador e as mesmas ferramentas
  (alvos de 40 px).
- **Teclado e foco:** o foco começa no Voltar, percorre os controles com contorno visível de 2 px
  sobre o véu e fica preso no visualizador (Tab/Shift+Tab); Esc fecha; as setas esquerda/direita
  trocam de foto.
- **Navegação entre fotos do chamado:** setas laterais circulares (44 px) no meio da tela e as
  setas do teclado; passa por grupos, fotos avulsas e fotos com envio não confirmado (cópia local),
  na ordem da conversa, sem misturar outros chamados do histórico. Na primeira/última foto a seta
  correspondente fica desabilitada. Trocar de foto volta o zoom a 100%.
- **Zoom, arrastar e original:** continuam os controles atuais (%, −, +, Ajustar), roda, duplo
  clique e arrastar com zoom; o botão de abrir o original abre em nova guia.
- **Pílula Baixar:** pílula com ícone e a palavra **Baixar** no centro inferior do visualizador
  (40 px no computador; 44 px no celular), sobre o véu, longe das setas. O nome acessível é
  `Baixar <nome do arquivo>` (o do arquivo ou `imagem.<extensão>`) e o `title` mostra o nome.
  Ela acompanha a seleção: ao navegar, passa a baixar a nova foto. Vale no chat de Chamados e na
  ficha de Atendimentos, inclusive para quem só lê. Não existe "Baixar todas" e a **foto de
  perfil não recebe Baixar** nem navegação. A ação **Baixar** junto da miniatura continua igual
  (pílula escura sobre a imagem) e a imagem enviada ainda não confirmada baixa pela cópia local.
- **Foto de perfil:** a mesma barra de fechamento, só com Voltar e X; a foto ao centro, com nome e
  telefone embaixo (e sem contador, setas, zoom ou Baixar). O mesmo visualizador abre pelo
  cabeçalho do chamado e pela ficha do contato.

### Fotos consecutivas agrupadas (chat de Chamados e ficha de Atendimentos)

- **Regra da spec:** duas ou mais fotos consecutivas elegíveis, com até 1 minuto entre as
  consecutivas, viram um grupo. Legenda quebra o grupo (a foto com legenda fica sozinha e as
  seguintes podem formar outro grupo), mensagem intermediária também; foto enviando ou com falha
  fica **fora** do grupo, em balão próprio (Enviando com o relógio no mesmo azul; Falhou com
  `danger-soft`, borda `danger`, Reenviar e motivo como hoje; na ficha só de leitura, sem
  Reenviar).
- **Composição em grade estilo WhatsApp**, na largura da foto avulsa (21,5 rem, limitada à largura
  do balão), proporção 16:10 com recorte `cover` e cantos de 6 px:
  - **2 fotos:** lado a lado, colunas iguais.
  - **3 fotos:** uma grande à esquerda (ocupa as duas linhas) e duas empilhadas à direita.
  - **4 fotos:** grade 2 × 2.
  - **5 ou mais:** grade 2 × 2 com **+N** sobre a quarta foto (`+2` para seis); clicar na quarta
    abre essa foto e as demais aparecem pela navegação.
- **Cada foto guarda a sua marca no grupo:** reação no canto inferior esquerdo (pílula com emoji e
  contagem), citação no canto superior esquerdo (ícone de aspas, com o trecho no `title` e no nome
  acessível), situação de envio no canto inferior direito (check, dois checks; Lida em
  `success-soft`), e o botão **⋯** de ações no canto superior direito — aparece ao passar o mouse
  ou focar no ladrilho no computador e fica sempre visível no celular. A **hora** fica no rodapé do
  grupo. O balão mantém a cor do lado (recebido `card`/`line`, enviado `primary`) e o canto
  inferior arredondado do lado.
- **Ordem e autoria:** mesma ordem das mensagens e mesma divisão por lado (recebido à esquerda,
  enviado à direita) do chat de Chamados; a ficha de Atendimentos usa o mesmo componente e as
  mesmas regras, só de leitura.
- O agrupamento é só apresentação: não muda dados, ordem nem permissões de cada mensagem.

### Cenas

- `conversa` — chat de Chamados com grupo recebido de 3, foto com legenda sozinha, grupo enviado
  de 2 e foto com falha fora do grupo; clique em qualquer foto abre o visualizador e navega pelas
  7 fotos do chamado.
- `grupos` — formatos de 2, 3, 4 e 6 fotos, com reação, citação, situação de envio e ⋯.
- `excecoes` — legenda quebra o grupo e intervalo acima de 1 minuto separa.
- `envio` — grupo de 2 entregues; uma foto ainda enviando e uma com falha, em balões próprios.
- `visualizador` — visualizador aberto na 2ª de 7 fotos.
- `perfil` — foto de perfil ampliada pela ficha do contato (e o mesmo abre pelo cabeçalho).
- `ficha` — ficha de Atendimentos só de leitura com o mesmo agrupamento; `&foto=5` mostra o
  visualizador com Baixar.

## Como rodar

```bash
make dev-restart
```

Capturas (desktop, 1440×1000; a prévia de celular usa uma moldura de 390 px no desktop):

```bash
cd frontend && node shot889.mjs ../prototype-captures
```

## Capturas

- `889-01-conversa.png` — Chamados: grupo recebido de 3, foto com legenda, grupo enviado de 2 e
  foto com falha.
- `889-02-grupos.png` — os formatos de 2, 3, 4 e 6 fotos.
- `889-03-excecoes.png` — legenda e intervalo acima de 1 minuto.
- `889-04-envio.png` — enviando e com falha fora do grupo.
- `889-05-visualizador.png` — foto ampliada: Voltar, contador, ferramentas, setas e pílula Baixar.
- `889-06-visualizador-foco-baixar.png` — foco de teclado na pílula Baixar.
- `889-07-visualizador-ultima.png` — última foto (7 de 7), seta direita desabilitada.
- `889-08-perfil.png` — foto de perfil ampliada, com nome e telefone e sem Baixar.
- `889-09-ficha.png` — ficha de Atendimentos só de leitura, mesmo agrupamento.
- `889-10-ficha-visualizador.png` — ficha com o visualizador aberto e Baixar.
- `889-11-escuro.png` — visualizador no tema escuro.
- `889-12-celular-conversa.png` — prévia no celular: grupo com ⋯ sempre visível e pílula Baixar da
  miniatura com 44 px.
- `889-13-celular-visualizador.png` — prévia no celular: Voltar e X na linha 1, contador e
  ferramentas na linha 2, setas e Baixar.
- `889-14-celular-perfil.png` — prévia no celular: foto de perfil ampliada sem Baixar.
- `889-15-grupo-acoes.png` — botão ⋯ aparecendo ao passar o mouse em uma foto do grupo.
- `889-16-alto-contraste.png` — visualizador no alto contraste.
