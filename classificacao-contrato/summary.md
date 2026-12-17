# Jornada classificacao-contrato: PASSOU

Commit `d7cdd7d823d2b8410da1e6b7ec365b78824ef391`, início 2026-12-17T23:19:06.369Z, duração 2 s.

### Passos

1. ok: Preparar setor, módulo, órgão, contato e atendente com de-para (838 ms)
2. ok: Criar classificações com e sem de-para e encerrar chamados com elas (492 ms)
3. ok: Editar o de-para depois do encerramento e enfileirar os dois chamados (35 ms)
4. ok: O robô recebe a Classificação editada no contrato neutro (23 ms)
5. ok: Classificação sem de-para não chega ao robô, falha com o motivo exato e não pausa (283 ms)
6. ok: Corrigir o de-para e Tentar de novo envia a Classificação corrigida (236 ms)

### Estado final observado

Contrato neutro do chamado A:

```json
{
  "classification": "Abertura nova",
  "protocol": "2026-000001"
}
```

Estado final do chamado B antes da correção:

```json
{
  "status": "failed",
  "error_kind": "mapping_missing",
  "error_reason": "Classificação sem Classificação no legado: Sem de-para",
  "next_attempt_at": null
}
```

Contrato neutro do chamado B após Tentar de novo:

```json
{
  "classification": "Corrigida",
  "protocol": "2026-000002"
}
```
