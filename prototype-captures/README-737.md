# Protótipo #737 — Baixar junto da miniatura da imagem

Branch `prototype/737`, a partir da `develop` (`949b09a`), em 08/12/2026. Dados fictícios.
Ajuste de tela existente, então **uma proposta só**, em três apresentações da mesma ação:
**Baixar** junto da miniatura da imagem, recebida e enviada, na tela **Chamados** e na ficha de
**Atendimento encerrado** (só leitura).

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=737` — a barra do rodapé troca versão (A/B/C) e tela
(Chamados / Atendimento encerrado). Parâmetros diretos:

`?prototype=737&variant=A|B|C&tela=chamados|encerrado&tema=claro|escuro&captura=1`

`captura=1` esconde a barra de controle. Capturas em **1440x1000** (só desktop).

## As três apresentações

| Versão | Ideia | Onde fica | Teclado | Celular |
| --- | --- | --- | --- | --- |
| **A** | Ícone + palavra, **abaixo** da miniatura | Logo abaixo da imagem, alinhada à esquerda, tom discreto que escurece no hover | Tab depois da miniatura, anel de foco visível | Mesmo desenho, alvo de 44 px de altura |
| **B** (recomendada) | Ícone + palavra, **sobre** a miniatura | Pílula no canto inferior direito, fundo escuro translúcido, **sempre visível** | Tab depois da miniatura, anel de foco visível | Pílula cresce para 44 px de altura e mais respiro |
| **C** | Só o ícone, **sobre** a miniatura | Botão redondo no canto inferior direito, **sempre visível**; a palavra surge no hover/foco | Tab depois da miniatura, anel de foco visível | Só o ícone, alvo de 44x44 px |

Em todas:

- O link é real, para `/api/media/{id}?download=1`, com `download` e `aria-label` "Baixar {nome}";
  na imagem enviada ainda não confirmada usa a URL local (o `blob:`), como o documento.
- O nome é o `fileName` da imagem enviada (`protocolo-2026-000512.png`) ou `imagem.<extensão>` na
  recebida (`imagem.jpg`), e o `title` traz o nome inteiro.
- **A miniatura continua abrindo o visualizador ampliado** (zoom, arrastar, abrir original em nova
  guia), e o visualizador **não ganha Baixar**. Na captura `737-09` ele está aberto para conferir.
- Figurinha continua sem ação; documento continua com o cartão Visualizar/Baixar de hoje; mídia
  indisponível continua só com o aviso.
- Nada de botão direito nem menu: a ação aparece na tela, inclusive no celular.

## Conferência no celular

O desenho responde em 320, 360 e 390 px de largura, sem rolagem horizontal (a largura do
documento fica igual à da janela). A ação aparece sempre junto da miniatura, sem menu nem botão
direito: A e B com 44 px de altura, C com alvo de 44x44 px. O nome acessível é "Baixar {nome}" —
o `fileName` na imagem enviada e `imagem.<extensão>` na recebida. As capturas do repositório
seguem em 1440x1000, conforme a regra de só desktop.

## Por que a B é a recomendada

A palavra deixa a ação óbvia (diferente da C, que exige reconhecer o ícone), e ficar **sobre** a
imagem evita o problema da A: a linha "Baixar" abaixo da miniatura cai entre a imagem e a legenda
quando a mensagem tem legenda, parecendo parte do texto. A pílula com fundo escuro translúcido
mantém o contraste sobre print claro ou escuro, sem esconder a imagem inteira, e o alvo de 44 px
resolve o toque no celular.

## As capturas

- `737-01-variante-A-chamados` — A na tela Chamados, imagem recebida e enviada.
- `737-02-variante-B-chamados` — B na tela Chamados, imagem recebida, enviada e a enviada ainda
  não confirmada ("Enviando", URL local).
- `737-03-variante-C-chamados` — C na tela Chamados; na captura, o mouse está sobre uma das
  imagens para mostrar a palavra surgindo.
- `737-04-variante-A-encerrado` — A na ficha do atendimento encerrado, só leitura.
- `737-05-variante-B-encerrado` — B na ficha do atendimento encerrado.
- `737-06-variante-C-encerrado` — C na ficha do atendimento encerrado.
- `737-07-foco-de-teclado` — B com foco de teclado na ação Baixar (anel visível).
- `737-08-tema-escuro` — B no tema escuro.
- `737-09-visualizador-sem-baixar` — o visualizador ampliado aberto: continua com zoom, ajustar,
  abrir original e fechar, sem Baixar.
- `737-10-chamados-imagem-enviada` — a conversa rolada até as duas imagens enviadas, cada uma com
  a ação Baixar (a segunda ainda não confirmada).
- `737-11-chamados-enviando` — a imagem enviada ainda não confirmada com o link local.
- `737-12-encerrado-outras-midias` — a ficha encerrada rolada: figurinha, documento e mídia
  indisponível continuam sem ação nova; só a imagem ganha Baixar.

## O que não muda

Permissão (a mesma de ver a imagem, inclusive só leitura e atendimento encerrado), a rota de mídia
e o backend, o visualizador ampliado, o documento, a figurinha, o vídeo, o áudio, a foto de contato
e a miniatura da prévia de link. Sem backend novo.
