# Protótipo #862 — situação de entrega e hora no balão como no WhatsApp

Ajuste do rodapé do balão do chat de Chamados (`TicketPage.tsx`, `StatusFooter` / `MessageBubble`
com `modern`). Uma única versão (proposta), com cenas de cada estado. Descartável, fora da main.

## O que muda

- **Ícones no lugar do texto** (`lucide-react`, traço 1.7, 15 px, caixa fixa de 15 px):
  - **Enviando** = `Clock` (relógio).
  - **Enviada** = `Check` (1 check).
  - **Entregue** = `CheckCheck` (2 checks).
  - **Lida** = `CheckCheck` em outra cor: `text-success-soft` (o verde-claro dos tokens no
    tema claro; verde-escuro no escuro). Os três primeiros usam `text-primary-foreground/70` no
    balão azul, para o lido (mais claro e esverdeado) se distinguir melhor do restante.
  - **Falhou** = `CircleAlert` em `text-danger`. O balão com falha continua `danger-soft` com
    borda `danger`, e o **Reenviar** continua como hoje (ícone `RotateCw` no rodapé, com o
    motivo no tooltip ao passar o mouse, focar pelo teclado ou tocar).
- **Hora e ícone juntos no canto inferior direito**, num grupo com 4 px entre os dois
  (`gap-1`). O nome da situação sai do rodapé: fica só no **tooltip** do ícone e no **nome
  acessível** (`role="img"` com `aria-label` = Enviando / Enviada / Entregue / Lida / Falhou),
  com o mesmo `data-slot="message-status"` de hoje.
- **Sem mudar o tamanho do balão**: as cinco situações usam a mesma caixa de ícone e o espaço do
  Reenviar continua reservado (`size-8`), agora **antes** do grupo da hora + ícone. Assim o grupo
  fica encostado no canto direito em todos os estados e o botão Reenviar, na falha, ocupa esse
  espaço sem o balão crescer. Ordem no rodapé: `Ver versões` (quando editada), espaço do Reenviar
  ou Reenviar, **hora + ícone**, `· Editada` / `· Excluída`.
- **Mensagens recebidas**: só a hora, alinhada à direita, sem ícone.
- **Foco de teclado** no ícone: contorno de 2 px afastado 2 px (`outline-primary-foreground` no
  balão azul; `outline-focus` na falha). O tooltip abre no foco, no mouse e no toque (4 s).
- Vale para texto, imagem, documento, áudio e citação; o áudio enviado mantém a linha do
  atendente (regra 3) e a mensagem editada mantém `Ver versões` e `· Editada`.

## Cenas e parâmetros

`http://localhost:5473/?prototype=862` (ou pelo Tailscale, com o endereço abaixo).
A barra flutuante troca de cena; as setas do teclado também.

- `cena=conversa` (padrão), `mesmo-balao`, `tipos`, `falha`, `recebidas`
- `tema=claro|escuro`, `contraste=alto`, `captura=1` (esconde a barra)

Link ao vivo: `http://gc-11.tail9dcef6.ts.net:5473/?prototype=862&cena=conversa`

## Como rodar

```bash
make dev-restart
```

Capturas (só computador):

```bash
cd frontend && node shot862.mjs ../prototype-captures
```

## Capturas

- `862-01-conversa.png` — conversa com os cinco estados e uma recebida (tema claro)
- `862-02-tooltip-entregue.png` — tooltip "Entregue" ao passar o mouse
- `862-03-tooltip-lida.png` — tooltip "Lida" ao passar o mouse
- `862-04-falha.png` — balões com falha (texto longo e curto), com Reenviar
- `862-05-falha-tooltip-falhou.png` — tooltip "Falhou" no ícone de alerta
- `862-06-falha-tooltip-reenviar.png` — motivo no Reenviar ("… Toque para reenviar.")
- `862-07-foco-teclado.png` — foco de teclado no ícone de Lida, com tooltip e contorno
- `862-08-mesmo-balao.png` — o mesmo balão nos cinco estados, mesma largura e altura
- `862-09-tipos.png` — imagem, documento, áudio e citação; editada com Ver versões
- `862-10-recebidas.png` — mensagens recebidas só com a hora, à direita
- `862-11-escuro.png` — conversa no tema escuro
- `862-12-alto-contraste.png` — conversa no alto contraste
