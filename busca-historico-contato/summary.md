# Jornada busca-historico-contato: PASSOU

Commit `6cc3d5a19545197c9256cb6754f15496c1952d79`, início 2026-12-01T16:28:05.592Z, duração 1 s.

### Passos

1. ok: Preparar setor com um atendente (224 ms)
2. ok: Preparar um órgão (13 ms)
3. ok: Primeiro chamado encerrado (20 ms)
4. ok: Segundo chamado encerrado, com o termo na mensagem (13 ms)
5. ok: Entrar pela tela de login (406 ms)
6. ok: Abrir o histórico do contato em Contatos, sem busca (347 ms): `01-historico-sem-busca.png`
7. ok: Conferir a busca no endpoint que a aba vai usar (73 ms)
8. ok: Estado final no banco (57 ms)

### Estado final observado

Busca no histórico do contato:

```json
{
  "contracheque": [
    "2026-000002"
  ],
  "notaFiscal": [
    {
      "field": "message",
      "excerpt": "Preciso da nota fiscal por e-mail"
    }
  ],
  "termoCurto": [
    null,
    null
  ]
}
```

Chamados do contato:

```json
[
  {
    "protocol": "2026-000002",
    "status": "closed",
    "subject": "Contracheque"
  },
  {
    "protocol": "2026-000003",
    "status": "closed",
    "subject": "Férias"
  }
]
```
