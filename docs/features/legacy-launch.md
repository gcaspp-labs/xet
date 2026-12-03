# Lançamento no legado

As regras de quais atendimentos entram na fila do sistema legado (o "Cadastro de Atendimentos" da 4R) e de quais dados o robô recebe. O robô em si e a tela ficam nos tickets seguintes da spec [#410](https://github.com/gcaspp-labs/xet/issues/410).

## Situação do lançamento

Cada atendimento tem no máximo um lançamento, na tabela `legacy_launches`, ligado ao chamado:

| Situação | Significado |
| --- | --- |
| `pending` | A lançar: está na fila, sem erro. |
| `launched` | Lançado, com o número que o legado devolveu e a data. |
| `failed` | Erro, com o tipo e o motivo em português e o número de tentativas. |

Um chamado nunca tem dois lançamentos. Quando a linha já existe, enfileirar de novo não muda nada, e um lançamento `launched` não volta para a fila.

## Quais atendimentos são lançáveis

- **Lançável:** chamado encerrado normalmente (`status = 'closed'` e `closure_type = 'resolved'`), inclusive o registro por telefone, que já nasce encerrado.
- **Não lançável:** cancelado, transferido para outro setor (a etapa de origem) e mesclado (o atendimento que foi mesclado num pendente).
- O chamado que **recebeu** uma mesclagem (spec [#332](https://github.com/gcaspp-labs/xet/issues/332)) é lançado uma vez só, com os dados finais.
- Corrigir um atendimento **antes** do lançamento vale: o robô lê os dados na hora de lançar. Corrigir **depois** de lançado não muda o legado, não cria lançamento novo e não volta o `launched` para a fila.

## Enfileirar

`Enqueue` grava o lançamento como `pending` quando o chamado é lançável. Ele roda dentro da transação de quem chama, para o encerramento, o registro por telefone e a mesclagem gravarem o lançamento junto com o chamado, e não duplica: a chave é o chamado (`on conflict (ticket_id) do nothing`).

## Dados enviados ao robô

O `Prepare` monta o lançamento neutro do contrato do robô ([#411](https://github.com/gcaspp-labs/xet/issues/411)) e confere o de-para antes de entregar:

| Campo | Origem no XET |
| --- | --- |
| Protocolo | Protocolo do chamado. |
| Concluído | Fim do chamado (`ended_at`). |
| Contato | Nome do contato do chamado. |
| Cliente | `organizations.legacy_code` do órgão do chamado. |
| Setor | `modules.legacy_sector` do módulo escolhido, quando preenchido; senão, `sectors.legacy_sector` do setor do chamado. |
| Usuário | `users.legacy_user` de quem encerrou (`closed_by_id`). |
| Sistema | `modules.legacy_system` do módulo escolhido. |
| Solicitação | Assunto, linha em branco, a primeira mensagem recebida do contato, a linha `Protocolo XET: <protocolo>` e, com mais de um módulo, a linha `Outros módulos: <nomes>`. |
| Solução | Resolução do formulário de encerramento. |

O **módulo escolhido** é o primeiro em ordem alfabética do nome entre os módulos do chamado (`ticket_modules`), sem diferenciar maiúsculas e desempatando pelo id, ativo ou não. É **um lançamento só**: nunca um lançamento por módulo. Com mais de um módulo, os demais entram, na mesma ordem alfabética e separados por vírgula, na linha `Outros módulos` da Solicitação.

O **Setor do módulo tem prioridade** sobre o do setor do chamado. É o que separa Social de GED, que no legado são dois setores.

A **Solicitação** não leva mensagem enviada pelo setor. No registro por telefone, que não tem conversa, ficam só o assunto, a linha em branco e o protocolo (e a linha dos outros módulos, quando houver). A primeira mensagem recebida também não entra quando é só mídia, sem texto ou com legenda em branco: nesse caso a Solicitação fica igual à do telefone. A linha do protocolo permite a operação *procurar* do robô e a conferência à mão.

## De-para faltando

O de-para faltando **nunca chega ao robô**. O `Prepare` devolve o erro de domínio `MappingMissing`, o lançamento fica `failed` com `mapping_missing` e o motivo, sem tentativa automática e sem acionar a pausa por falhas seguidas. Depois de corrigir o cadastro, **Tentar de novo** reenvia.

Os motivos são exatamente:

- `Usuário não encontrado no legado: atendente <nome>`
- `Módulo não configurado: <módulo> sem Sistema no legado`
- `Setor não configurado: <módulo> e <setor> sem Setor no legado` (o módulo escolhido e o setor do chamado, pelo nome)
- `Órgão sem Código no legado: <órgão>`
- `Chamado sem módulo.` — só quando o chamado não tem módulo nenhum.

## Fora do escopo / limites conhecidos

- O encerramento ainda não chama a fila, e o lote, o automático, a tela de Configurações e a situação na ficha são tickets seguintes da spec #410.
- O robô não é chamado por este código: ele pega o trabalho pela API interna, num ticket seguinte.

## Relacionado

- Dados: `legacy_launches`, `ticket_modules`, `tickets`, `contacts`, `organizations`, `sectors`, `users`, `modules`.
- Regras do encerramento: [closing.md](closing.md). Cancelamento: [cancellation.md](cancellation.md). Transferência: [transfers.md](transfers.md). Pendente e mesclagem: [queue.md](queue.md).

## Histórico

- 2026-12-02: criado com as regras de lançáveis e de-para do ticket [#416](https://github.com/gcaspp-labs/xet/issues/416), pela spec [#410](https://github.com/gcaspp-labs/xet/issues/410).
