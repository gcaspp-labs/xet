# Jornada mesclado-no-atendimento: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:48.641Z, duração 4 s.

### Passos

1. ok: Preparar um atendimento encerrado mesclado num chamado pendente (1303 ms)
2. ok: Atendimentos: o mesclado aparece com a situação Mesclado e o link para o original (421 ms): `01-lista-com-mesclado.png`
3. ok: O link da lista abre o chamado original, já encerrado, em Atendimentos (237 ms): `02-original-em-atendimentos.png`
4. ok: A ficha do mesclado só avisa a mesclagem, com o link, sem conversa e sem Corrigir (501 ms): `03-ficha-do-mesclado.png`
5. ok: O histórico do contato mostra o mesclado com a situação Mesclado (198 ms): `04-historico-do-contato.png`
6. ok: Estado final no banco (425 ms)

### Estado final observado

Chamado mesclado (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"merged\",\"merged_into_ticket_id\":62}]"
```

Chamado original (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"resolved\",\"subject\":\"Comprovante de férias\"}]"
```
