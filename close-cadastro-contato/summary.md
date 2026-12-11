# Jornada close-cadastro-contato: PASSOU

Commit `8873d0b14be56dd55e8f5c0a5f6666d986efd626`, início 2026-12-11T20:31:19.674Z, duração 5 s.

### Passos

1. ok: Preparar setor com módulos, um órgão e um chamado de contato não cadastrado (729 ms)
2. ok: Atendente assume o chamado (339 ms)
3. ok: Atendente digita o registro com o contato ainda não cadastrado (202 ms): `01-digitacao-antes-do-cadastro.png`
4. ok: Cadastrar o contato preenche órgão e módulos sem perder o texto (1220 ms): `02-cadastro-preencheu-orgao-e-modulo.png`
5. ok: Encerrar com os dados do cadastro (292 ms)
6. ok: Estado final no banco (186 ms)

### Estado final observado

Chamado encerrado com o cadastro do contato:

```json
{
  "status": "closed",
  "subject": "Contracheque",
  "resolution": "Enviada a segunda via.",
  "organization": "Prefeitura 079676107",
  "modules": "Folha"
}
```
