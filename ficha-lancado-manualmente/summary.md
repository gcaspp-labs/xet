# Jornada ficha-lancado-manualmente: PASSOU

Commit `08c4976d453dbbab4f5dc644bc7e939b13fa3ccf`, início 2026-12-10T01:09:22.913Z, duração 4 s.

### Passos

1. ok: Preparar um setor com um chamado encerrado e resolvido (1066 ms)
2. ok: O administrador marca o lançamento manual, com o número do 4R (36 ms)
3. ok: O supervisor vê a faixa Lançado manualmente com o número, quem marcou e a data, sem botão (431 ms): `01-faixa-lancado-manualmente.png`
4. ok: O atendente continua sem ver a faixa (932 ms): `02-atendente-sem-faixa.png`
5. ok: Estado final no banco (133 ms)

### Estado final observado

Lançamento no legado:

```json
{
  "status": "manual",
  "legacy_number": "005432",
  "marked_by_id": 1,
  "marked_at": "2026-12-10T01:09:24.165307+00:00"
}
```
