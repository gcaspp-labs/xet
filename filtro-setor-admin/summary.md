# Jornada filtro-setor-admin: PASSOU

Commit `797a098ec731f6350b5c96598aa0b3cc808b258b`, início 2026-12-02T00:09:40.825Z, duração 13 s.

### Passos

1. ok: Preparar dois setores (1055 ms)
2. ok: Preparar chamados nos dois setores (650 ms)
3. ok: A tela abre em Todos os setores, com as três listas de todos (248 ms): `01-todos-os-setores.png`
4. ok: Escolher um setor filtra Fila, Pendentes e Meus chamados (687 ms): `02-setor-escolhido.png`
5. ok: Recarregar mantém a escolha (496 ms): `03-recarregado.png`
6. ok: Abrir um chamado de outro setor troca o filtro para o setor dele (719 ms): `04-chamado-de-outro-setor.png`
7. ok: Esc volta para Chamados com o setor escolhido (146 ms): `05-esc-com-setor.png`
8. ok: Devolver à fila volta para Chamados com o setor escolhido (1252 ms): `06-devolver-com-setor.png`
9. ok: Cancelar também volta para Chamados com o setor escolhido (1200 ms): `07-cancelar-com-setor.png`
10. ok: Em Todos os setores, o Novo chamado pede o setor antes do resto (2023 ms): `08-novo-chamado-pede-setor.png`, `09-novo-chamado-setor-escolhido.png`
11. ok: Com um setor escolhido, o Novo chamado usa o setor sem pedir de novo (2683 ms): `10-novo-chamado-com-setor.png`
12. ok: Estado final no banco (604 ms)

### Estado final observado

Chamados por setor e situação:

```json
[
  {
    "sector_id": 1,
    "status": "queued",
    "n": 1
  },
  {
    "sector_id": 1,
    "status": "pending",
    "n": 1
  },
  {
    "sector_id": 1,
    "status": "closed",
    "n": 1
  },
  {
    "sector_id": 2,
    "status": "queued",
    "n": 2
  },
  {
    "sector_id": 2,
    "status": "pending",
    "n": 1
  }
]
```

Chamados em atendimento do administrador:

```json
{
  "quantidade": 0
}
```
