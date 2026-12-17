# Jornada correcao-classificacao: PASSOU

Commit `666578246d835074ec62b0d5eafae560fb37c601`, início 2026-12-17T21:02:17.972Z, duração 8 s.

### Passos

1. ok: Preparar setor com classificações ativas e desativada, módulo, órgão e chamado encerrado sem classificação (967 ms)
2. ok: Atendente assume o chamado e encerra sem classificação (1159 ms)
3. ok: Correção põe a classificação e registra no histórico (1367 ms): `01-correcao-por-classificacao.png`, `02-historico-classificacao-posta.png`
4. ok: Correção troca a classificação e registra os dois valores no histórico (889 ms): `03-historico-classificacao-trocada.png`
5. ok: Classificação desativada no chamado continua marcada e é mantida ao corrigir outro campo (1195 ms): `04-correcao-mantem-desativada.png`
6. ok: Correção tira a classificação e o histórico mostra o valor novo vazio (1058 ms): `05-historico-classificacao-removida.png`

### Estado final observado

Chamado mantém a classificação desativada depois da correção:

```json
[
  {
    "classification": "Dúvidas",
    "active": false
  }
]
```

Chamado sem classificação depois de tirar na correção:

```json
[
  {
    "status": "closed",
    "classification_id": null
  }
]
```
