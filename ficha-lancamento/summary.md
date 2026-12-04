# Jornada ficha-lancamento: PASSOU

Commit `97cc385ccb8f73ab6911b5dc1b38e02d95b6af84`, início 2026-12-04T15:57:36.912Z, duração 4 s.

### Passos

1. ok: Preparar um setor, um órgão e um chamado encerrado sem de-para (863 ms)
2. ok: Administrador sobe o lote com o chamado (497 ms): `01-lote-enviado.png`
3. ok: O robô pega a fila e o de-para faltando vira erro (135 ms)
4. ok: Supervisor vê a faixa com o erro na aba Detalhes (279 ms): `02-supervisor-erro.png`
5. ok: Tentar de novo volta o item para A lançar sem recarregar (98 ms): `03-supervisor-a-lancar.png`
6. ok: Atendente abre a ficha e não vê a situação (627 ms): `04-atendente-sem-bloco.png`
7. ok: Estado final no banco (128 ms)

### Estado final observado

Lançamento com de-para faltando:

```json
{
  "status": "failed",
  "error_kind": "mapping_missing",
  "error_reason": "Usuário não encontrado no legado: atendente Atendente1 856913588"
}
```

Lançamento depois do Tentar de novo:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null
}
```

Protocolo:

```json
"2026-000001"
```
