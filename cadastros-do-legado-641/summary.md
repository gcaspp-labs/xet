# Jornada cadastros-do-legado-641: PASSOU

Commit `0ac8e54ba5988579a2d725fc5eec853c08825429`, início 2026-12-03T17:44:51.613Z, duração 10 s.

### Passos

1. ok: Preparar um setor sem módulos (612 ms)
2. ok: Administrador cria um módulo com Sistema e Setor no legado (1627 ms): `01-janela-modulo-com-os-dois-campos.png`, `02-lista-admin-com-a-linha-no-legado.png`
3. ok: Limpar o Setor no legado tira só ele da linha (705 ms): `03-lista-admin-so-com-o-sistema.png`
4. ok: Falha no de-para mantém a janela aberta e o reenvio completa (3199 ms): `04-aviso-de-modulo-salvo-sem-o-de-para.png`, `05-reenvio-completou-sem-duplicar.png`
5. ok: No celular a linha quebra e a tela não rola de lado (810 ms): `06-lista-admin-no-celular.png`
6. ok: Supervisor não vê os campos nem a linha, e salvar preserva o de-para (1094 ms): `07-janela-do-supervisor-sem-os-campos.png`
7. ok: Estado final no banco (284 ms)

### Estado final observado

Módulos do setor:

```json
[
  {
    "name": "Módulo com falha",
    "legacy_system": "SISTEMA",
    "legacy_sector": null
  },
  {
    "name": "Módulo legado revisado",
    "legacy_system": "PROTOCOLO",
    "legacy_sector": null
  }
]
```
