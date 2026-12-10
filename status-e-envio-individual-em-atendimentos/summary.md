# Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `156301c90abc42c3d65a7e47529e7cab928eea4b`, início 2026-12-10T02:39:50.992Z, duração 12 s.

### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (2935 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (678 ms): `01-lista-com-os-seis-estados.png`
3. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (637 ms): `02-motivo-pelo-mouse.png`, `03-motivo-pelo-teclado.png`
4. ok: Tentar de novo leva o Erro para Na fila com o dado da API (435 ms): `04-depois-do-tentar-de-novo.png`
5. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (735 ms): `05-fila-pausada-aviso.png`
6. ok: Colocar na fila funciona com a fila pausada (365 ms): `06-colocado-na-fila-pausado.png`
7. ok: No celular os cartões mostram o estado e o toque abre o motivo (688 ms): `07-cartoes-no-celular.png`, `08-toque-no-erro-celular.png`, `09-aviso-da-pausa-celular.png`
8. ok: Supervisor marca Lançado manualmente com o número e desfaz (1390 ms): `10-lancado-manualmente.png`, `11-lancado-manualmente-desfeito.png`
9. ok: Administrador vê a coluna no setor do chamado (468 ms): `12-admin-coluna.png`
10. ok: Atendente vê a coluna só nos chamados que ele encerrou, com a ação Lançado manualmente (653 ms): `13-atendente.png`, `14-atendente-celular.png`
11. ok: Estado final no banco (519 ms)

### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000001\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000002\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000003\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000004\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\",\"marked\":false},{\"protocol\":\"2026-000005\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000007\",\"status\":\"manual\",\"reserved\":false,\"legacy_number\":\"4788\",\"marked\":true},{\"protocol\":\"2026-000008\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```
