# Jornada setor-endereco: PASSOU

Commit `37044ebe408dc22586cb6d93bf982dd2780be393`, início 2026-12-11T20:45:48.521Z, duração 11 s.

### Passos

1. ok: Preparar dois setores, filas, chamados em atendimento e um pendente (1939 ms)
2. ok: Todos os setores mostra fila, meus chamados e pendentes dos dois setores (643 ms): `01-todos-os-setores.png`
3. ok: Escolher o setor A filtra a tela inteira e escreve ?setor no endereço (559 ms): `02-setor-a.png`
4. ok: Recarregar e voltar/avançar mantêm o setor e o seletor (1026 ms): `03-voltar-avancar.png`
5. ok: Abrir um chamado de outro setor troca o filtro sem entrada nova no histórico (734 ms): `04-outro-setor-troca-filtro.png`
6. ok: Trocar o seletor com o chamado aberto não fecha nem muda o setor dele (1006 ms): `05-troca-seletor-com-chamado-aberto.png`
7. ok: Sair do chamado volta com ?setor no mesmo setor e sem ?aba (739 ms): `06-saida-do-chamado.png`
8. ok: ?aba=pendentes convive com o setor escolhido (532 ms): `07-aba-pendentes-com-setor.png`
9. ok: ?setor inexistente cai em Todos os setores (454 ms): `08-setor-inexistente.png`
10. ok: Atendente não tem seletor e vê só o próprio setor (1492 ms): `09-atendente-sem-seletor.png`
11. ok: Estado final no banco (204 ms)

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
