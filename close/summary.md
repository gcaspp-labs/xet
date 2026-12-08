# Jornada close: FALHOU

Commit `30412349668d175eb3057884afae99a975151d8a`, início 2026-12-08T01:32:32.604Z, duração 29 s.

### Passos

1. ok: Preparar setor conectado com módulos, um órgão e um chamado de número desconhecido (576 ms)
2. ok: Atendente assume o chamado (374 ms)
3. ok: Formulário vazio não encerra e diz o que falta (365 ms): `01-formulario-incompleto.png`
4. ok: Com o contato sem cadastro, o backend recusa o encerramento (891 ms): `02-contato-sem-cadastro.png`
5. ok: Atendente cadastra o contato pelo próprio formulário (589 ms)
6. ok: Fim antes do início é recusado (151 ms)
7. ok: Com tudo certo, encerra e volta a Chamados, com o atendimento no histórico (659 ms): `03-formulario-completo.png`, `04-historico-encerrados.png`
8. ok: Supervisor vê o atendimento no histórico, sem recarregar (115 ms): `05-supervisor-historico.png`
9. ok: Chamado encerrado abre a ficha só leitura e não aceita resposta (508 ms): `06-chamado-encerrado.png`
10. ok: Nova mensagem do cliente abre outro chamado, sem reabrir (339 ms): `07-novo-chamado-na-fila.png`
11. FALHOU: Cancelar pelo X da fila, com a confirmação no item e sem motivo, dispensa o cadastro (20175 ms)

### Falha

```text
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
Expected substring: "Cancelar o chamado de Paula Golpe? Ele não é reaberto."
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' }) with timeout 20000ms
  - waiting for getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })

    at captureRawStack (/home/thiagocalazans/code/xet-implementer/frontend/node_modules/playwright-core/lib/coreBundle.js:9282:17)
    at callMatcherAsStep (/home/thiagocalazans/code/xet-implementer/frontend/node_modules/playwright/lib/matchers/expect.js:13316:57)
    at Object.toContainText (/home/thiagocalazans/code/xet-implementer/frontend/node_modules/playwright/lib/matchers/expect.js:13308:23)
    at /home/thiagocalazans/code/xet-implementer/scripts/verify/journeys/close.mjs:175:27
    at async Journey.step (/home/thiagocalazans/code/xet-implementer/scripts/verify/scripts/journey-lib.mjs:136:21)
    at async file:///home/thiagocalazans/code/xet-implementer/scripts/verify/journeys/close.mjs:165:3
    at async journey (/home/thiagocalazans/code/xet-implementer/scripts/verify/scripts/journey-lib.mjs:536:5)
    at async file:///home/thiagocalazans/code/xet-implementer/scripts/verify/journeys/close.mjs:4:1
```

Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:

```text
               total       usada       livre    compart.  buff/cache  disponível
Mem.:          15422        9151        2685        1813        5732        6270
Swap:           2047        1735         312

procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd  livre   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  1 1776656 2749916 163100 5706952    7   21  5512   557 4178    3  2  1 96  1  0  0
 0  1 1776656 2746484 163100 5707540    0    0     0     0 6232 7667  3  1 89  7  0  0
 0  1 1776656 2748604 163100 5710364    0    0   656     0 5506 5734  2  1 90  7  0  0
```
