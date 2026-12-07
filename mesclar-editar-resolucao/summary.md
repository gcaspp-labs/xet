# Jornada mesclar-editar-resolucao: PASSOU

Commit `c7e4a6d96d9bf50940cde28e4b3642d76f9dce1c`, início 2026-12-07T11:45:02.282Z, duração 6 s.

### Passos

1. ok: Preparar setor com módulo e órgão, com o contato cadastrado (674 ms)
2. ok: Primeiro atendimento chega, é assumido e encerrado (1536 ms)
3. ok: O contato volta a escrever e o atendente assume o chamado novo (647 ms): `01-chamado-novo-em-atendimento.png`
4. ok: A janela escolhe o encerrado e pergunta se a resolução será editada (467 ms): `02-escolha-do-destino.png`, `03-pergunta-editar-resolucao.png`
5. ok: A edição traz a resolução atual e a situação do lançamento (656 ms): `04-edicao-da-resolucao.png`, `05-resolucao-vazia-recusada.png`
6. ok: A ficha do destino mostra a resolução nova, o histórico e a conversa (522 ms): `06-destino-com-a-resolucao-editada.png`, `07-chamado-novo-mesclado.png`
7. ok: Estado final no banco: resolução editada, sem lançamento e auditoria (427 ms)

### Estado final observado

Destino encerrado com a resolução editada:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Contracheque",
  "resolution": "Enviada a segunda via corrigida, com o número certo.",
  "launches": 0,
  "messages": 2
}
```

Chamado novo mesclado no destino:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 1,
  "messages": 0
}
```

Auditoria da edição na mesclagem:

```json
{
  "ticket_id": 1,
  "action": "ticket_corrected",
  "changes": {
    "resolution": {
      "to": "Enviada a segunda via corrigida, com o número certo.",
      "from": "Enviada a segunda via."
    }
  },
  "reason": "Mesclagem do chamado «2026-000002»"
}
```
