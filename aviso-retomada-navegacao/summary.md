# Jornada aviso-retomada-navegacao: PASSOU

Commit `99bd33e6650b03ffa012f890511eaeae13e8c643`, início 2026-12-11T23:59:58.089Z, duração 8 s.

### Passos

1. ok: Preparar setor com um atendente e a primeira mensagem do cliente (633 ms)
2. ok: Atendente assume o chamado e o coloca como pendente, com motivo (803 ms)
3. ok: Cliente volta a escrever e o chamado novo entra na Fila (218 ms)
4. ok: Retomar pela aba Pendentes é recusado e mostra o aviso (362 ms): `01-aviso-na-aba-pendentes.png`
5. ok: Abrir outro chamado tira o aviso (501 ms): `02-outro-chamado-sem-aviso.png`
6. ok: Esc volta para a lista sem o aviso (643 ms): `03-esc-sem-aviso.png`
7. ok: Voltar e avançar do navegador não levam o aviso (1282 ms): `04-voltar-avancar-sem-aviso.png`
8. ok: Sair para Atendimentos não leva o aviso (668 ms): `05-atendimentos-sem-aviso.png`
9. ok: Sair para o Dashboard não leva o aviso (803 ms): `06-dashboard-sem-aviso.png`
10. ok: Retomar de novo, depois de tudo, funciona (669 ms): `07-retomada-de-novo.png`
11. ok: Estado final no banco: o pendente voltou ao atendimento e o chamado novo foi cancelado (261 ms)

### Estado final observado

Aviso na tela ao abrir outro chamado (ms):

```json
451
```

Aviso na tela ao sair com Esc (ms):

```json
344
```

Aviso na tela ao voltar e avançar (ms):

```json
{
  "aoVoltar": 275,
  "aoAvancar": 284
}
```

Aviso na tela ao sair para Atendimentos (ms):

```json
367
```

Aviso na tela ao sair para o Dashboard (ms):

```json
325
```

Chamado pendente retomado:

```json
{
  "status": "in_progress",
  "assignee_id": 7
}
```

Chamado novo cancelado:

```json
{
  "status": "closed"
}
```
