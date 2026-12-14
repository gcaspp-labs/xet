# Jornada usuarios-pagina: PASSOU

Commit `bce7c0fec3e7fde30144b9929dd21f1441518a9b`, início 2026-12-14T17:52:20.596Z, duração 5 s.

### Passos

1. ok: Preparar setor com um supervisor e 12 atendentes (2623 ms)
2. ok: Administrador abre Configurações › Usuários pelo menu (364 ms)
3. ok: Busca do setor mostra 10 usuários na primeira página e 13 no total (205 ms): `01-usuarios-pagina-1.png`
4. ok: Próxima página mostra os 3 usuários restantes (238 ms): `02-usuarios-pagina-2.png`
5. ok: Recarregar mantém a página 2 e a busca (357 ms)
6. ok: Estado final no banco (113 ms)

### Estado final observado

Usuários do setor criado:

```json
[
  {
    "total": 13
  }
]
```
