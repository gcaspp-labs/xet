## Protótipo — contador de não lidas em Meus chamados

Branch: [`prototype/314`](https://github.com/gcaspp-labs/xet/tree/prototype/314) (descartável, só dados fictícios, só desktop).

Para ver: suba o frontend da branch (`cd frontend && BACKEND_URL=http://127.0.0.1:9 npm run dev -- --port 5314`) e abra `/chamados?prototype=314&estado=nao-lidas&tema=claro`. A barra inferior simula mensagem recebida, marca tudo como lido e troca o tema; clicar num chamado abre e zera o contador dele.

**Proposta:** uma versão só, porque é ajuste no item que já existe. O contador fica no fim da primeira linha do item, **logo antes do horário**: pílula cheia em `accent` com o número em `mono-num` de 10,5 px, 20 px de altura e raio de pílula, a mesma peça que o sino e a aba "Fila" já usam. Acima de 99 mostra `99+`. O contato e a prévia ficam em negrito (a prévia sobe de `ink-soft` para `ink`); o protocolo continua igual. Item lido e chamado aberto com a aba visível não mostram nada.

O contador vem antes do horário de propósito: o nome é o que encolhe, então o horário continua encostado à direita e não anda quando o contador aparece; como os dígitos são tabulares, os contadores ficam alinhados entre os itens.

| Estado | Captura |
| --- | --- |
| Com não lidas: 1, 2, 4, 12 e `99+` (claro) | [314-nao-lidas-claro.png](https://github.com/gcaspp-labs/xet/blob/prototype/314/prototype-captures/314-nao-lidas-claro.png) |
| Com não lidas (escuro) | [314-nao-lidas-escuro.png](https://github.com/gcaspp-labs/xet/blob/prototype/314/prototype-captures/314-nao-lidas-escuro.png) |
| Com não lidas (alto contraste) | [314-nao-lidas-contraste.png](https://github.com/gcaspp-labs/xet/blob/prototype/314/prototype-captures/314-nao-lidas-contraste.png) |
| Chamado aberto, sem contador e sem negrito | [314-aberto-claro.png](https://github.com/gcaspp-labs/xet/blob/prototype/314/prototype-captures/314-aberto-claro.png) |
| Nenhuma não lida, lista como hoje | [314-limpo-claro.png](https://github.com/gcaspp-labs/xet/blob/prototype/314/prototype-captures/314-limpo-claro.png) |

**Acessibilidade:** o número visível é `aria-hidden` e um texto só para leitor de tela dá o nome "1 mensagem não lida" / "N mensagens não lidas", com o número real (não "99+"), sem duplicar o número na leitura do item. O contador é `bg-primary` sobre `text-primary-foreground` (`--on-accent`), que inverte no tema escuro. Contraste conferido: claro `#FFFFFF` sobre `#01466F`, escuro `#04131C` sobre `#4BAECE`, alto contraste `#FFFFFF` sobre `#01466F` — todos acima de 7:1. Com o texto em 130% o número continua dentro da pílula.

Laboratório, a proposta atende ou o que gostaria de mudar?
