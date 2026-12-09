# Verification run-20261208-222200

Commit: 7ff8af7d18dbd6d52f7aa485e300f85e477c4780. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| edit-delete-messages-chamados | proved | edit-delete-messages-chamados/ |
| excluida-725 (provisional, só desta execução) | proved | excluida-725/ |

A `edit-delete-messages-chamados`, que já está no mapa, percorre o fluxo inteiro depois da mudança: editar, recusar edição do WhatsApp, excluir para mim e a alteração vinda do cliente. Continua passando, e a captura `mensagem-ocultada` mostra o balão oculto com o atendente identificado.

A `excluida-725` é provisória porque nenhuma jornada do mapa confere quem enviou a mensagem excluída. Ela prepara setor conectado e contato pela API, entra pela tela, assume o chamado, envia um texto e exclui para mim pelo menu; depois confere:

1. no tema claro, o balão com a linha `Atendente1 …` acima de "Mensagem excluída no XET" e o texto original fora da conversa (`01-mensagem-enviada-sem-nome.png`, `02-excluida-com-autor-claro.png`);
2. no tema escuro, a mesma identificação (`03-excluida-com-autor-escuro.png`).

Estado final no banco: a mensagem segue como `origin = agent`, com `deletion_scope = local` e `deletion_origin = agent`; nenhuma rota, consulta ou migração mudou.

## Comparison with the design

O protótipo aprovado (#725) não mostra uma mensagem excluída; a regra dele, de o balão enviado perder a linha do nome, continua valendo para as mensagens com conteúdo. O caso da excluída não tem captura aprovada para comparar.

## Not proved

- O envio real ao WhatsApp continua verificação manual com número de teste; aqui o adaptador é o falso, como manda o `commands.md`.

## Errors in the log

none
