# Jornada status-e-envio-individual-em-atendimentos: PASSOU

Commit `cbc49d7c5e31aa3b590dbabcf2cfdec75f9c5059`, início 2026-12-15T20:09:20.483Z, duração 20 s.

### Passos

1. ok: Preparar um setor com sete atendimentos encerrados e a fila do legado (3921 ms)
2. ok: Supervisor vê a coluna e os seis estados, sem ordenar a coluna (1255 ms): `01-lista-com-os-seis-estados.png`, `02-detalhe-lancado.png`
3. ok: Ao rolar, o cabeçalho fixo fica por cima da coluna Status no legado (157 ms): `03-cabecalho-por-cima-ao-rolar.png`
4. ok: O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha (881 ms): `04-motivo-pelo-mouse.png`, `05-motivo-pelo-teclado.png`
5. ok: Tentar de novo leva o Erro para Na fila com o dado da API (815 ms): `06-depois-do-tentar-de-novo.png`
6. ok: Com a fila pausada, o Tentar de novo mostra o aviso do 409 (1364 ms): `07-fila-pausada-aviso.png`
7. ok: Colocar na fila funciona com a fila pausada (700 ms): `08-colocado-na-fila-pausado.png`
8. ok: No celular os cartões mostram o estado e o toque abre o motivo (1625 ms): `09-detalhe-lancado-celular.png`, `10-cartoes-no-celular.png`, `11-toque-no-erro-celular.png`, `12-aviso-da-pausa-celular.png`
9. ok: Supervisor marca Lançado manualmente com o número e desfaz (2561 ms): `13-detalhe-lancado-manualmente.png`, `14-lancado-manualmente.png`, `15-lancado-manualmente-desfeito.png`
10. ok: Administrador vê a coluna no setor do chamado (665 ms): `16-admin-coluna.png`
11. ok: Atendente vê a coluna só nos chamados que ele encerrou, com Lançado manualmente e Tentar de novo em Erro (2344 ms): `17-atendente.png`, `18-atendente-tentar-de-novo-pausado.png`, `19-atendente-celular.png`
12. ok: Estado final no banco (748 ms)

### Estado final observado

Lançamentos do setor:

```json
"[{\"protocol\":\"2026-000001\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000002\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000003\",\"status\":\"pending\",\"reserved\":true,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000004\",\"status\":\"launched\",\"reserved\":false,\"legacy_number\":\"458721\",\"marked\":false},{\"protocol\":\"2026-000005\",\"status\":\"failed\",\"reserved\":false,\"legacy_number\":null,\"marked\":false},{\"protocol\":\"2026-000007\",\"status\":\"manual\",\"reserved\":false,\"legacy_number\":\"4788\",\"marked\":true},{\"protocol\":\"2026-000008\",\"status\":\"pending\",\"reserved\":false,\"legacy_number\":null,\"marked\":false}]"
```

Fila do legado:

```json
"{\"paused\":true,\"paused_reason\":\"O login no legado foi recusado\"}"
```
