# Jornada rotas-registradas: FALHOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:37:24.971Z, duração 190 s.

### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (368 ms)
2. ok: Preparar sessões: anônimo, vencida, atendente, supervisor, administrador (302 ms)
3. ok: Matriz Chromium head x base: 210 combinações (140177 ms)
4. FALHOU: Matriz Firefox sem sessão: 84 combinações (46932 ms)

### Falha

```text
page.waitForLoadState: Timeout 30000ms exceeded.
    at visit (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:77:16)
    at async file:///home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:95:20
    at async file:///home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:89:91
    at async pool (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:89:5)
    at async matrix (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:94:5)
    at async Journey.step (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/scripts/verify/scripts/journey-lib.mjs:163:21)
    at async file:///home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:121:14
    at async journey (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/scripts/verify/scripts/journey-lib.mjs:561:5)
    at async file:///home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/rotas-registradas.mjs:15:1
```

Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:

```text
               total       usada       livre    compart.  buff/cache  disponível
Mem.:          15412        9662         538        1731        7936        5750
Swap:           7705        6053        1652

procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 2  0 6198708 551408   668 8126188   3   64   334  1774 3642    4  1  1 98  0  0  0
 0  0 6198708 643048   668 8126056   0    0    16   236 4724 4214  2  1 97  0  0  0
 0  0 6198708 643840   668 8127516   0    0   112  4080 2792 3761  0  1 99  0  0  0
```

### Estado final observado

Chromium: combinações e divergências:

```json
{
  "combinacoes": 210,
  "divergencias": []
}
```
