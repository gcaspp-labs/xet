# Jornada classificacao-encerramento-avulso: PASSOU

Commit `7fc23792d836ed118aefa363780f2e36145b98cf`, início 2026-12-17T19:39:42.969Z, duração 9 s.

### Passos

1. ok: Preparar setor com classificações ativa e desativada, módulo, órgão e chamado de contato cadastrado (918 ms)
2. ok: Atendente assume o chamado do setor com classificações (86 ms)
3. ok: Formulário de encerramento mostra só as classificações ativas e aceita escolher (870 ms): `01-encerramento-com-classificacao.png`
4. ok: Encerra com a classificação escolhida e grava a referência (412 ms)
5. ok: Preparar setor sem classificações, com módulo, órgão e chamado de contato cadastrado (609 ms)
6. ok: Atendente do setor sem classificações assume o chamado (112 ms)
7. ok: Setor sem classificação mostra o campo desabilitado e encerra sem classificação (1134 ms): `02-encerramento-sem-classificacao.png`
8. ok: Registrar atendimento avulso oferece só as classificações ativas e grava a escolhida (1393 ms): `03-avulso-com-classificacao.png`
9. ok: Registrar atendimento avulso no setor sem classificação mostra o campo desabilitado e registra sem classificação (1815 ms)

### Estado final observado

Chamado encerrado com classificação:

```json
[
  {
    "status": "closed",
    "classification": "Abertura"
  }
]
```

Chamado encerrado sem classificação:

```json
[
  {
    "status": "closed",
    "classification_id": null
  }
]
```

Atendimento avulso registrado com classificação:

```json
[
  {
    "status": "closed",
    "classification": "Abertura"
  }
]
```

Atendimento avulso registrado sem classificação:

```json
[
  {
    "status": "closed",
    "classification_id": null
  }
]
```
