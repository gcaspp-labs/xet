# Jornada formularios-iniciais: PASSOU

Commit `00c3519875d552ea2ca18236690cf775be72680e`, início 2026-12-11T20:12:31.635Z, duração 5 s.

### Passos

1. ok: Preparar setor com módulos, dois órgãos e dois contatos cadastrados (1421 ms)
2. ok: O contato escolhido entra com o órgão e o módulo dele (320 ms): `01-contato-a.png`
3. ok: Trocar o contato monta o formulário do contato novo (653 ms): `02-contato-b.png`
4. ok: O registro entra em Atendimentos com o protocolo (563 ms): `03-registro-em-atendimentos.png`
5. ok: Estado final no banco (141 ms)

### Estado final observado

Atendimentos avulsos do setor:

```json
[
  {
    "protocol": "2026-000005",
    "status": "closed",
    "channel": "phone",
    "contact": "Bia Formulário 952572",
    "subject": "Consulta de cadastro"
  }
]
```
