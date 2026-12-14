# Jornada mesclado-no-atendimento: PASSOU

Commit `e8ed677a5d652d7fded52651cc9c9564a8dd613b`, início 2026-12-14T17:56:24.392Z, duração 3 s.

### Passos

1. ok: Preparar um atendimento encerrado mesclado num chamado pendente (903 ms)
2. ok: Atendimentos: o mesclado aparece com a situação Mesclado e o link para o original (434 ms): `01-lista-com-mesclado.png`
3. ok: O link da lista abre o chamado original, já encerrado, em Atendimentos (213 ms): `02-original-em-atendimentos.png`
4. ok: A ficha do mesclado só avisa a mesclagem, com o link, sem conversa e sem Corrigir (472 ms): `03-ficha-do-mesclado.png`
5. ok: O histórico do contato mostra o mesclado com a situação Mesclado (240 ms): `04-historico-do-contato.png`
6. ok: Estado final no banco (263 ms)

### Estado final observado

Chamado mesclado (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"merged\",\"merged_into_ticket_id\":15}]"
```

Chamado original (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"resolved\",\"subject\":\"Comprovante de férias\"}]"
```
