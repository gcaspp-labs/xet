# Jornada legado-do-supervisor: PASSOU

Commit `f8662bc14f8325e1e643ac6f60d9bc623e80b0f5`, início 2026-12-09T14:13:48.563Z, duração 5 s.

### Passos

1. ok: Preparar o setor do supervisor e um outro setor (866 ms)
2. ok: Supervisor vê Setores no menu e só o próprio setor na lista (323 ms): `01-lista-so-do-proprio-setor.png`
3. ok: Nome e e-mail desabilitados; o supervisor grava o Setor no legado (890 ms): `02-formulario-do-setor.png`, `03-setor-no-legado-salvo.png`
4. ok: Supervisor grava os códigos de legado do módulo do próprio setor (1573 ms): `04-formulario-do-modulo.png`, `05-modulo-com-codigos-de-legado.png`, `06-modulo-sem-sistema.png`
5. ok: O supervisor recebe 403 no setor e no módulo de outro setor (113 ms)
6. ok: Estado final no banco (383 ms)

### Estado final observado

Setor do supervisor:

```json
[
  {
    "name": "Setor 628564412",
    "legacy_sector": "CONTABILIDADE"
  }
]
```

Módulos do setor:

```json
[
  {
    "name": "Folha de pagamento",
    "legacy_system": null,
    "legacy_sector": "RECURSOS HUMANOS"
  }
]
```

Setor alheio intacto:

```json
[
  {
    "name": "Setor 628565081",
    "legacy_sector": null
  }
]
```
