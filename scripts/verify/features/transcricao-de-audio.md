# Transcrever o áudio recebido

O cliente manda áudio pelo WhatsApp e o atendente lê o que ele pediu, no lugar de ouvir. O áudio
**recebido** ganha o botão **Transcrever** abaixo do player; o XET transcreve no servidor da
empresa, por um clique, e o texto fica salvo para todos que veem o chamado (#569, #573).

## Sub-features

- [jornada] Sem transcrição, o botão **Transcrever** aparece no balão do áudio recebido.
- [jornada] O clique mostra **Transcrevendo…** na hora e, quando o serviço termina, o texto aparece
  sozinho, pelo aviso em tempo real, sem recarregar a página.
- [jornada] A falha mostra **Não foi possível transcrever.** e o botão **Tentar de novo**, que
  transcreve de novo.
- [jornada] Áudio acima de 10 minutos mostra **Áudio longo demais para transcrever**, sem botão.
- [jornada] O texto continua lá ao reabrir a conversa.
- [não coberto] Áudio enviado pelo atendente, mensagem apagada e mídia indisponível não mostram
  bloco nenhum (testes de integração em
  `backend/internal/features/helpdesk/transcription_conversation_test.go`).
- [não coberto] O texto e o botão no detalhe do atendimento encerrado (`frontend/e2e/transcricao.spec.ts`).
- [manual] A transcrição de um áudio real, com o Whisper no servidor: tempo e memória ficam
  registrados em conferência própria na issue.

## How to get to it

1. Um áudio do cliente chega e o atendente assume o chamado em `/chamados`.
2. O bloco da transcrição fica dentro do balão do áudio, abaixo do player.

## Driving it

```bash
scripts/verify/scripts/drive.sh transcricao-de-audio
```

- Áudio recebido: `t.phone(setor).receiveAudio(contato, { durationSeconds })`.
- Controle do serviço falso: `t.transcriber('hold' | 'release' | 'fail' | 'reset')`.
- Balão: `getByRole('region', { name: 'Conversa', exact: true }).getByRole('listitem', { name: 'Mensagem recebida' })`,
  com o botão `getByRole('button', { name: 'Transcrever' })` e o estado `getByRole('status')`.

## Gotchas

- O serviço falso é um só para a instância: `hold` segura **todos** os áudios, então a jornada solta
  (`release`) antes de seguir e volta ao normal (`reset`) depois da falha.
- A duração do áudio é a que o WhatsApp informa na mensagem; o conteúdo do OGG não importa para a
  regra dos 10 minutos.
- O texto do falso é fixo (`Transcrição de teste do áudio.`), então a jornada prova o estado e o
  texto, não a qualidade da transcrição.
- O adaptador falso não prova o WhatsApp real nem o Whisper: a transcrição de um áudio de verdade é
  `[manual]`.

## Estado final observável

- **Tela:** os dois áudios transcritos com o rótulo **Transcrição** e o texto, e o áudio longo com o
  aviso e sem botão.
- **`messages`:** três mensagens de áudio recebidas no chamado do contato.
- **`message_transcriptions`:** `done` com o texto nos dois primeiros áudios, e nenhuma linha no
  áudio acima de 10 minutos.
