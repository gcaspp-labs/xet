# Protótipo #737 — Baixar junto da miniatura da imagem

Branch `prototype/737`, a partir da `develop` (`949b09a`), em 08/12/2026. Dados fictícios.
Ajuste de tela existente, então **uma proposta só**, já aprovada por Laboratório em 08/12/2026:
**Baixar** junto da miniatura da imagem, recebida e enviada, na tela **Chamados** e na ficha de
**Atendimento encerrado** (só leitura). A versão aprovada é a **B** (pílula com ícone e palavra
sobre a imagem); o protótipo agora mostra só ela.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=737` — a barra do rodapé troca a tela (Chamados / Atendimento
encerrado) e o tema. Parâmetros diretos:

`?prototype=737&tela=chamados|encerrado&tema=claro|escuro&captura=1`

`captura=1` esconde a barra de controle. Capturas em **1440x1000** (só desktop).

## A apresentação aprovada (B)

| Onde fica | Desenho | Teclado | Celular |
| --- | --- | --- | --- |
| Sobre a miniatura, canto inferior direito | Pílula com ícone de download e a palavra **Baixar**, fundo escuro translúcido, **sempre visível** | Tab depois da miniatura, anel de foco visível | Pílula cresce para 44 px de altura e mais respiro |

- O link é real, para `/api/media/{id}?download=1`, com `download` e `aria-label` "Baixar {nome}";
  na imagem enviada ainda não confirmada usa a URL local (o `blob:`), como o documento.
- O nome é o `fileName` da imagem enviada (`protocolo-2026-000512.png`) ou `imagem.<extensão>` na
  recebida (`imagem.jpg`), e o `title` traz o nome inteiro.
- **A miniatura continua abrindo o visualizador ampliado** (zoom, arrastar, abrir original em nova
  guia), e o visualizador **não ganha Baixar**. Na captura `737-05` ele está aberto para conferir.
- Figurinha continua sem ação; documento continua com o cartão Visualizar/Baixar de hoje; mídia
  indisponível continua só com o aviso.
- Nada de botão direito nem menu: a ação aparece na tela, inclusive no celular.

## Por que esta apresentação

A palavra deixa a ação óbvia, e ficar **sobre** a imagem evita o problema de uma linha abaixo da
miniatura, que cai entre a imagem e a legenda quando a mensagem tem legenda, parecendo parte do
texto. A pílula com fundo escuro translúcido mantém o contraste sobre print claro ou escuro, sem
esconder a imagem inteira, e o alvo de 44 px resolve o toque no celular.

## Conferência no celular

O desenho responde em 320, 360 e 390 px de largura, sem rolagem horizontal (a largura do
documento fica igual à da janela). A ação aparece sempre junto da miniatura, sem menu nem botão
direito, com 44 px de altura e "Baixar {nome}" como nome acessível. As capturas do repositório
seguem em 1440x1000, conforme a regra de só desktop.

## As capturas

- `737-01-chamados` — a tela Chamados, imagem recebida e enviada, cada uma com a pílula Baixar.
- `737-02-encerrado` — a ficha do atendimento encerrado, só leitura.
- `737-03-foco-de-teclado` — foco de teclado na ação Baixar (anel visível).
- `737-04-tema-escuro` — o tema escuro.
- `737-05-visualizador-sem-baixar` — o visualizador ampliado aberto: continua com zoom, ajustar,
  abrir original e fechar, sem Baixar.
- `737-06-chamados-imagem-enviada` — a conversa rolada até as duas imagens enviadas, cada uma com
  a ação Baixar.
- `737-07-chamados-enviando` — a imagem enviada ainda não confirmada, com o link local.
- `737-08-encerrado-outras-midias` — a ficha encerrada rolada: figurinha, documento e mídia
  indisponível continuam sem ação nova; só a imagem ganha Baixar.

## O que não muda

Permissão (a mesma de ver a imagem, inclusive só leitura e atendimento encerrado), a rota de mídia
e o backend, o visualizador ampliado, o documento, a figurinha, o vídeo, o áudio, a foto de contato
e a miniatura da prévia de link. Sem backend novo.
