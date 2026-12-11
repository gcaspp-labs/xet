# Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `c8ad63a93099844f2be9b3f64b30c46d3483ea77`, início 2026-12-11T00:17:25.427Z, duração 11 s.

### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (2781 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (684 ms): `01-lista-com-os-seis-estados.png`
3. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (696 ms): `02-motivo-pelo-mouse.png`, `03-motivo-pelo-teclado.png`
4. ok: Tentar de novo leva o Erro para Na fila com o dado da API (366 ms): `04-depois-do-tentar-de-novo.png`
5. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (719 ms): `05-fila-pausada-aviso.png`
6. ok: Colocar na fila funciona com a fila pausada (344 ms): `06-colocado-na-fila-pausado.png`
7. ok: No celular os cartões mostram o estado e o toque abre o motivo (658 ms): `07-cartoes-no-celular.png`, `08-toque-no-erro-celular.png`, `09-aviso-da-pausa-celular.png`
8. ok: Supervisor marca Lançado manualmente com o número e desfaz (1330 ms): `10-lancado-manualmente.png`, `11-lancado-manualmente-desfeito.png`
9. ok: Administrador vê a coluna no setor do chamado (463 ms): `12-admin-coluna.png`
10. ok: Atendente vê a coluna só nos chamados que ele encerrou, com a ação Lançado manualmente (685 ms): `13-atendente.png`, `14-atendente-celular.png`
11. ok: Estado final no banco (501 ms)

### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000010\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000011\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000012\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000013\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\",\"marked\":false},{\"protocol\":\"2026-000014\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000016\",\"status\":\"manual\",\"reserved\":false,\"legacy_number\":\"4788\",\"marked\":true},{\"protocol\":\"2026-000017\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```
