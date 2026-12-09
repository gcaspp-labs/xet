# Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `87360a928cedc739d0a32ab48d815298f39ebb02`, início 2026-12-09T05:29:51.756Z, duração 9 s.

### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (2428 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (509 ms): `01-lista-com-os-seis-estados.png`
3. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (650 ms): `02-motivo-pelo-mouse.png`, `03-motivo-pelo-teclado.png`
4. ok: Tentar de novo leva o Erro para Na fila com o dado da API (364 ms): `04-depois-do-tentar-de-novo.png`
5. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (699 ms): `05-fila-pausada-aviso.png`
6. ok: Colocar na fila funciona com a fila pausada (385 ms): `06-colocado-na-fila-pausado.png`
7. ok: No celular os cartões mostram o estado e o toque abre o motivo (689 ms): `07-cartoes-no-celular.png`, `08-toque-no-erro-celular.png`, `09-aviso-da-pausa-celular.png`
8. ok: Administrador vê a coluna no setor do chamado (408 ms): `10-admin-coluna.png`
9. ok: Atendente vê a lista como hoje, sem coluna, ação ou detalhe (486 ms): `11-atendente.png`
10. ok: Estado final no banco (382 ms)

### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000001\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null},{\"protocol\":\"2026-000002\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null},{\"protocol\":\"2026-000003\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null},{\"protocol\":\"2026-000004\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\"},{\"protocol\":\"2026-000005\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null},{\"protocol\":\"2026-000007\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```
