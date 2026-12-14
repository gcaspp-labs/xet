# Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `a0a9a9947481a00a9253088cbbe9e310aad37430`, início 2026-12-14T15:17:54.041Z, duração 15 s.

### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (3486 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (692 ms): `01-lista-com-os-seis-estados.png`
3. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (716 ms): `02-motivo-pelo-mouse.png`, `03-motivo-pelo-teclado.png`
4. ok: Tentar de novo leva o Erro para Na fila com o dado da API (435 ms): `04-depois-do-tentar-de-novo.png`
5. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (872 ms): `05-fila-pausada-aviso.png`
6. ok: Colocar na fila funciona com a fila pausada (492 ms): `06-colocado-na-fila-pausado.png`
7. ok: No celular os cartões mostram o estado e o toque abre o motivo (756 ms): `07-cartoes-no-celular.png`, `08-toque-no-erro-celular.png`, `09-aviso-da-pausa-celular.png`
8. ok: Supervisor marca Lançado manualmente com o número e desfaz (1594 ms): `10-lancado-manualmente.png`, `11-lancado-manualmente-desfeito.png`
9. ok: Administrador vê a coluna no setor do chamado (697 ms): `12-admin-coluna.png`
10. ok: Atendente vê a coluna só nos chamados que ele encerrou, com Lançado manualmente e Tentar de novo em Erro (1247 ms): `13-atendente.png`, `14-atendente-tentar-de-novo-pausado.png`, `15-atendente-celular.png`
11. ok: Estado final no banco (701 ms)

### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000007\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000008\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000009\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000010\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\",\"marked\":false},{\"protocol\":\"2026-000011\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000013\",\"status\":\"manual\",\"reserved\":false,\"legacy_number\":\"4788\",\"marked\":true},{\"protocol\":\"2026-000014\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```
