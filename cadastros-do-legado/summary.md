# Jornada cadastros-do-legado: PASSOU

Commit `4e91da77789e2246712d8cbea3c3339e505b3155`, início 2026-12-03T17:01:34.391Z, duração 9 s.

### Passos

1. ok: Preparar setor com supervisor e entrar como administrador (1363 ms): `01-administrador-no-dashboard.png`
2. ok: Órgão: cria com Código no legado, lê, troca e limpa (2086 ms): `02-orgao-com-codigo-no-legado-no-formulario.png`, `03-orgao-com-linha-no-legado.png`, `04-orgao-sem-linha-no-legado.png`
3. ok: Setor: cria com Setor no legado, lê, troca e limpa (1813 ms): `05-setor-com-setor-no-legado-no-formulario.png`, `06-setor-com-linha-no-legado.png`, `07-setor-sem-linha-no-legado.png`
4. ok: Módulo: administrador grava Sistema e Setor no legado (1568 ms): `08-modulo-com-de-para-no-formulario.png`, `09-modulo-com-linha-no-legado.png`
5. ok: Supervisor: não vê os campos nem a linha, e salvar preserva o de-para (1876 ms): `10-supervisor-sem-linha-no-legado.png`, `11-supervisor-sem-campos-do-legado.png`
6. ok: Estado final no banco: órgão e setor limpos, de-para do módulo preservado (430 ms)

### Estado final observado

Órgão da jornada:

```json
[
  {
    "name": "Prefeitura Jornada 1796317295999",
    "legacy_code": null
  }
]
```

Setor da jornada:

```json
[
  {
    "name": "Setor Jornada 1796317295999",
    "legacy_sector": null
  }
]
```

Módulo da jornada depois do salvamento do supervisor:

```json
[
  {
    "name": "Módulo Jornada 1796317295999 revisado",
    "active": true,
    "legacy_system": "SISTEMA",
    "legacy_sector": "SOCIAL"
  }
]
```
