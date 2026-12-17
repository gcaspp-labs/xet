# Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `9a198f70a07abe955b45590a57ac40de965ecfa5`, início 2026-12-17T22:39:47.433Z, duração 16 s.

### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (2908 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (1105 ms): `01-lista-com-os-seis-estados.png`, `02-detalhe-lancado.png`
3. ok: Ao rolar, o cabeçalho fixo fica por cima da coluna Status no legado (173 ms): `03-cabecalho-por-cima-ao-rolar.png`
4. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (732 ms): `04-motivo-pelo-mouse.png`, `05-motivo-pelo-teclado.png`
5. ok: Tentar de novo leva o Erro para Na fila com o dado da API (559 ms): `06-depois-do-tentar-de-novo.png`
6. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (986 ms): `07-fila-pausada-aviso.png`
7. ok: Colocar na fila funciona com a fila pausada (489 ms): `08-colocado-na-fila-pausado.png`
8. ok: No celular os cartões mostram o estado e o toque abre o motivo (1425 ms): `09-detalhe-lancado-celular.png`, `10-cartoes-no-celular.png`, `11-toque-no-erro-celular.png`, `12-aviso-da-pausa-celular.png`
9. ok: Supervisor marca Lançado manualmente com o número e desfaz (2330 ms): `13-detalhe-lancado-manualmente.png`, `14-lancado-manualmente.png`, `15-lancado-manualmente-desfeito.png`
10. ok: Administrador vê a coluna no setor do chamado (500 ms): `16-admin-coluna.png`
11. ok: Atendente vê a coluna só nos chamados que ele encerrou, com Lançado manualmente e Tentar de novo em Erro (1850 ms): `17-atendente.png`, `18-atendente-tentar-de-novo-pausado.png`, `19-atendente-celular.png`
12. ok: Estado final no banco (504 ms)

### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000007\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000008\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000009\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000010\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\",\"marked\":false},{\"protocol\":\"2026-000011\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000013\",\"status\":\"manual\",\"reserved\":false,\"legacy_number\":\"4788\",\"marked\":true},{\"protocol\":\"2026-000014\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```
