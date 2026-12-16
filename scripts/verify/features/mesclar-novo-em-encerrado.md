# Mesclar um chamado novo num atendimento encerrado

O contato volta a falar depois do encerramento e o chamado novo entra na Fila. Em vez de cancelar um "obrigado", a pessoa mescla esse chamado num atendimento **já encerrado** do mesmo contato, setor e canal WhatsApp, de dois jeitos: pelo × da Fila, sem assumir, ou pelo item **Mesclar em encerrado ou pendente** do menu **Mais ações** depois de assumir, escolhendo qualquer encerrado elegível e podendo editar a resolução do destino (spec #681, tickets #683, #684, #685 e #686).

## Sub-features

- [jornada] O × do chamado na Fila abre **Mesclar com o último encerrado ou pendente**, com protocolo, data de encerramento, assunto, módulos, responsável e a situação do lançamento do destino, a lista do que a mesclagem faz e as ações **Cancelar chamado** e **Mesclar com este atendimento**. Sem encerrado elegível, a janela só oferece cancelar. Enquanto o robô envia o destino ao 4R, a janela mostra **Enviando**, avisa "Este atendimento está sendo enviado ao 4R agora. Aguarde o envio ao 4R para mesclar." e desabilita **Mesclar com este atendimento**.
- [jornada] A mesclagem pela Fila não assume o chamado: as mensagens do chamado novo passam para o destino, que continua **Encerrado** com assunto, resolução, módulos, órgão, responsável e lançamento; o fim passa ao momento da mesclagem e a conversa mostra "<quem> mesclou o chamado <protocolo> neste atendimento".
- [jornada] O chamado novo aparece em Atendimentos como **Mesclado**, com o link "Ver chamado <protocolo do destino>", e nada é enviado ao cliente.
- [jornada] Depois de assumir, o responsável acha **Mesclar em encerrado ou pendente** no menu **Mais ações** (⋯), depois de **Retomar chamado** e antes de **Devolver à fila**. A janela lista os encerrados do contato no setor e no WhatsApp, com o último marcado; a escolha de outro destino troca o cartão e o botão **Continuar**.
- [jornada] Enquanto o robô envia o destino ao 4R, a janela mostra **Enviando**, avisa "Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos." e desabilita o Continuar.
- [jornada] Depois do envio, a janela mostra **Lançado** com o número, pergunta **"Editar a resolução?"**, e a edição abre o campo com a resolução atual do destino e a situação do lançamento. Só a resolução muda; a auditoria registra o valor anterior e o motivo gerado "Mesclagem do chamado <protocolo>".
- [não coberto] Outro atendimento encerrado com a janela aberta, a recusa do robô (`409`), a recusa de quem não é o responsável, o chamado que saiu da Fila, o destino que deixou de ser elegível e a resolução inválida: ficam nos testes de `frontend/e2e/fila-mesclar-em-encerrado.spec.ts`, `frontend/e2e/mesclar-em-encerrado.spec.ts` e do backend.
- [não coberto] As situações **Erro** e **Sem lançamento** do destino e a mesclagem no celular, no tema escuro e com texto maior: também nos testes de tela (`mesclar-em-encerrado.spec.ts`, `fila-mesclar-em-encerrado.spec.ts`).
- [não coberto] O destino que recebe a mesclagem não conta como encerrado nem como cancelado no Dashboard: fica nos testes do backend e de `frontend/e2e/dashboard.spec.ts`.

## How to get to it

1. Entre como atendente do setor e tenha um contato cadastrado num órgão, com dois atendimentos já encerrados no WhatsApp, os dois com lançamento no legado (um já **Lançado**, o outro **Enviando**).
2. O contato escreve de novo: o chamado novo entra na Fila. Na linha dele, o **×** (nome acessível "Cancelar chamado de <contato>") abre a janela do último encerrado; enquanto o destino está em envio ao 4R, a janela bloqueia a mesclagem, e depois do envio **Mesclar com este atendimento** leva a conversa para ele sem assumir.
3. Para o outro caminho, o contato escreve mais uma vez e o atendente assume o chamado novo. No menu ⋯, **Mesclar em encerrado ou pendente** abre a escolha; **Continuar**, a pergunta da resolução; **Editar resolução**, o campo. A mesclagem abre a ficha do destino em `/atendimentos/<destino>`.

## Driving it

```bash
scripts/verify/scripts/drive.sh mesclar-novo-em-encerrado
```

- O setor, o órgão, o contato e os dois encerrados são preparação pela API (`t.seedSector`, `t.seedOrganization`, `t.admin`). O órgão ganha `legacyCode`, o módulo `legacySystem`, o setor `legacySector` e o atendente `legacyUser`, para o adaptador falso conseguir montar o lançamento: nada toca o 4R real.
- A chave do lançamento automático é ligada só para encerrar os dois atendimentos e desligada em seguida. Os dois ficam `pending` em `legacy_launches`.
- Antes de abrir o ×, o robô reserva os dois encerrados: o mais antigo (A) sai primeiro da fila e continua reservado até a janela de depois de assumir; o último (B), destino do ×, fica **Enviando** e depois **Lançado**. É assim que as duas janelas provam o bloqueio do envio ao 4R sem o legado real.
- O robô é o do contrato do adaptador falso: a jornada chama `POST /internal/legacy/next` no backend da execução (`VERIFY_APP_BACKEND_URL`, cujo padrão é `http://127.0.0.1:28090`) com o token fixo da execução e devolve `POST /internal/legacy/results` com `outcome: "launched"` e um número derivado do id do chamado, único por execução (o número tem chave única, e a mesma base pode receber a jornada mais de uma vez). Assim o destino fica **Enviando** e depois **Lançado** de verdade, sem o legado. Um lançamento de outra execução que apareça na frente é liberado como `failed`/`unavailable`, como em `lancamento-em-lote`; um dos chamados desta jornada não é liberado, e a jornada falha alto.
- A lista de destinos da janela se atualiza com um evento de chamado: por isso a jornada manda uma mensagem do contato depois de o robô responder, e ela entra no chamado novo.
- O destino da Fila é o **último** encerrado (B), já **Lançado** quando a mesclagem acontece: o × prova que mesclar não reenvia nem atualiza o lançamento. Depois de assumir, a jornada escolhe o mais antigo (A), cujo envio o robô conclui depois do bloqueio, para provar a escolha de outro destino e a edição da resolução.
- O contato da segunda pessoa não tem encerrado: é ele que mostra o estado sem destino na janela do ×.

## Gotchas

- O × da Fila **não cancela mais direto** (regra 3 de `cancellation.md`): ele abre a janela de mesclar ou cancelar. O nome acessível do botão continua "Cancelar chamado de <contato>".
- O destino da Fila é fixado quando a janela abre. Se outro atendimento for encerrado depois, a janela só avisa; o cartão e o envio continuam no destino mostrado.
- "Último" é o `closed_at` mais recente, não o `ended_at`: mesclar não muda a ordem dos destinos, porque o `closed_at` do destino é preservado.
- Registros por telefone (avulsos) não entram na escolha; a janela diz "Atendimentos avulsos não entram.".
- A janela de depois de assumir troca de título a cada etapa: **Mesclar com atendimento encerrado ou pendente**, **Editar a resolução?** e **Editar a resolução**. A de edição é a adaptação aprovada da #685, não as capturas antigas de vários lançamentos.
- O campo da resolução só é preenchido com o texto do destino quando ele muda; numa recusa, o texto digitado continua no campo.
- O lançamento **Lançado** do destino não é atualizado nem reenviado ao 4R; a edição da resolução fica só no XET e o aviso da tela diz isso. Um lançamento **A lançar** ou com **Erro** lê a resolução nova no próximo envio.
- `t.sql` é só leitura; o estado do lançamento vem do robô falso, não de escrita direta no banco.
- O atendimento A fica reservado pelo robô do primeiro passo até a janela de depois de assumir; a reserva vence em 10 min (`LegacyLaunchStaleAfter` em `backend/internal/features/helpdesk/legacy_queue.go`). Numa máquina lenta, se a jornada passar disso, o `results` de A é recusado e a jornada falha alto, sem esconder nada.

## Estado final observável

- **Tela:** a janela do × com o último encerrado, o bloqueio do envio e o chip do lançamento; o destino com a conversa do chamado novo e o aviso da mesclagem; a lista de Atendimentos com o chamado novo como Mesclado e o link; a janela de depois de assumir com o último marcado e o bloqueio do envio; a pergunta da resolução e o campo com o texto atual; a ficha do destino com a resolução editada e o histórico.
- **`tickets`:** o destino da Fila e o de depois de assumir continuam `closed`/`resolved`, com assunto, resolução (a editada no segundo), órgão e responsável preservados, sem `merged_into_ticket_id`, e `ended_at` maior que `closed_at`; os dois chamados novos ficam `closed`/`merged`, com `merged_into_ticket_id` no destino, sem assunto, resolução nem módulos e sem mensagens.
- **`legacy_launches`:** os dois destinos continuam `launched`, cada um com o número devolvido pelo robô e a mesma data de antes da mesclagem; os chamados novos não têm lançamento. A mesclagem não cria, não apaga nem reenfileira lançamento.
- **`messages`:** nenhuma mensagem `outbound` nos quatro chamados; o cliente não recebe nada.
- **`audit_logs`:** nos chamados novos, `ticket_merged` (com o destino e as mensagens movidas); nos destinos, `ticket_received_closed_merge` (com o protocolo do chamado novo e o novo `ended_at`); no destino editado, `ticket_corrected` com a resolução anterior e a nova e o motivo "Mesclagem do chamado «<protocolo>»".
