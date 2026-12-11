# Jornada setor-endereco: PASSOU

Commit `2b4c40fe866440351cc213770bd3a2a9de98491d`, início 2026-12-11T20:16:12.767Z, duração 10 s.

### Passos

1. ok: Preparar dois setores, filas, chamados em atendimento e um pendente (2005 ms)
2. ok: Todos os setores mostra fila, meus chamados e pendentes dos dois setores (725 ms): `01-todos-os-setores.png`
3. ok: Escolher o setor A filtra a tela inteira e escreve ?setor no endereço (597 ms): `02-setor-a.png`
4. ok: Recarregar e voltar/avançar mantêm o setor e o seletor (1003 ms): `03-voltar-avancar.png`
5. ok: Abrir um chamado de outro setor troca o filtro sem entrada nova no histórico (618 ms): `04-outro-setor-troca-filtro.png`
6. ok: Trocar o seletor com o chamado aberto não fecha nem muda o setor dele (820 ms): `05-troca-seletor-com-chamado-aberto.png`
7. ok: Sair do chamado volta com ?setor no mesmo setor e sem ?aba (660 ms): `06-saida-do-chamado.png`
8. ok: ?aba=pendentes convive com o setor escolhido (496 ms): `07-aba-pendentes-com-setor.png`
9. ok: ?setor inexistente cai em Todos os setores (456 ms): `08-setor-inexistente.png`
10. ok: Atendente não tem seletor e vê só o próprio setor (1383 ms): `09-atendente-sem-seletor.png`
11. ok: Estado final no banco (209 ms)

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
    "status": "in_progress",
    "n": 1
  },
  {
    "sector_id": 1,
    "status": "pending",
    "n": 1
  },
  {
    "sector_id": 2,
    "status": "queued",
    "n": 1
  },
  {
    "sector_id": 2,
    "status": "in_progress",
    "n": 1
  }
]
```
