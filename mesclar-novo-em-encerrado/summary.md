# Jornada mesclar-novo-em-encerrado: PASSOU

Commit `63a88b24bfc557f8ca5730bb991e3564b80da64a`, início 2026-12-06T23:08:31.107Z, duração 4 s.

### Passos

1. ok: Preparar setor, contato e dois atendimentos encerrados (944 ms)
2. ok: O responsável abre o chamado em atendimento por Meus chamados (158 ms): `01-chamado-em-atendimento-com-a-acao.png`
3. ok: A janela lista os encerrados e marca o último (545 ms): `02-janela-lista-e-ultimo-encerrado.png`
4. ok: No celular, no tema escuro e com texto grande a janela abre e não estoura (903 ms): `03-janela-celular-escuro-texto-grande.png`
5. ok: O responsável escolhe o encerrado mais antigo e confirma (485 ms): `04-janela-com-outro-destino-escolhido.png`, `05-destino-aberto-com-a-conversa-incorporada.png`
6. ok: Estado final no banco: o novo ficou Mesclado e o destino só mudou o fim (375 ms)

### Estado final observado

Chamado novo depois da mesclagem:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 1,
  "subject": null,
  "resolution": null
}
```

Atendimento de destino depois da mesclagem:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Acesso ao portal bloqueado",
  "closed_at": "2026-12-06T23:08:32.131353+00:00",
  "ended_at": "2026-12-06T23:08:34.570515+00:00"
}
```

Lançamentos no legado dos dois chamados:

```json
[]
```
