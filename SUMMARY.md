# Verification run-20261208-221106

Commit: 609f1bbe238d189a1db4d1f122c733f6c428472c. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| reply | proved | reply/ |
| consult-closed-tickets | proved | consult-closed-tickets/ |
| balao-725 (provisional, só desta execução) | proved | balao-725/ |

A jornada `reply` mostra o texto e o arquivo enviados no chat de Chamados sem a linha do nome, com o apelido em negrito no conteúdo. A `consult-closed-tickets` mostra a ficha do encerrado abrindo em modo só leitura, sem mudança de rota ou de comportamento.

A `balao-725` é provisória porque nenhuma jornada do mapa cobre o áudio enviado nem o balão clássico da ficha com uma mensagem enviada. Ela prepara setor, contato cadastrado e chamado assumido pela API (pré-condição), envia texto, áudio e cartão de contato pelo responsável e uma mensagem pelo celular do setor; depois abre `/chamados/:id` e `/atendimentos/:id` pela tela e confere:

1. texto enviado em Chamados sem a linha do nome, com `Atendente1 …:` em negrito no conteúdo (`01-chamados-texto-sem-nome.png`);
2. áudio enviado com a linha do nome acima do player (`02-chamados-audio-com-nome.png`);
3. "Enviada fora do sistema" na mensagem do celular do setor (`03-chamados-celular-do-setor.png`);
4. cartão de contato enviado como está, com a linha do nome (`04-chamados-cartao-de-contato.png`);
5. tema escuro com a mesma regra (`05-chamados-tema-escuro.png`);
6. ficha do atendimento encerrado mantendo a linha do nome no balão enviado, em estilo clássico (`06-atendimentos-com-linha-do-nome.png`).

Estado final no banco: as mensagens do chamado guardam autor, tipo e conteúdo, e o áudio segue como `audio` com o autor preenchido; nenhuma rota, consulta ou migração mudou.

## Comparison with the design

Comparado com as capturas aprovadas do protótipo da branch `prototype/725`:

- `725-01 · proposta na conversa` e `725-03 · proposta com mídia`: o texto e a mídia enviados ficam só com o apelido no conteúdo, e o áudio mantém a linha com o nome. Sem diferença de regra; os dados e os nomes são de teste, e a captura da verificação é 1280×800 contra 1440×1000 do protótipo.
- `725-05 · proposta no tema escuro`: mesma regra no escuro, sem diferença.
- O protótipo não mostra o cartão de contato enviado; ele continua como hoje, com a linha do nome, como pede o critério de aceite (o cartão não leva apelido no conteúdo).

## Not proved

- O envio real ao WhatsApp continua verificação manual com número de teste; aqui o adaptador é o falso, como manda o `commands.md`.
- Nada mais do que o ticket pede ficou de fora.

## Errors in the log

- `dashboard current e dashboard arrivals: context canceled` no backend: requisição do painel cancelada pela navegação da própria jornada, sem efeito na tela.
- `send message … sector not connected` no backend: é o passo "Número caído" da jornada `reply`, que derruba o setor de propósito para provar a falha e o Reenviar.
