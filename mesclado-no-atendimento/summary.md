# Jornada mesclado-no-atendimento: PASSOU

Commit `22781bb8a87369cce421853d6b3de8e59d7f8ce8`, início 2026-12-14T18:17:33.761Z, duração 4 s.

### Passos

1. ok: Preparar um atendimento encerrado mesclado num chamado pendente (1021 ms)
2. ok: Atendimentos: o mesclado aparece com a situação Mesclado e o link para o original (451 ms): `01-lista-com-mesclado.png`
3. ok: O link da lista abre o chamado original, já encerrado, em Atendimentos (242 ms): `02-original-em-atendimentos.png`
4. ok: A ficha do mesclado só avisa a mesclagem, com o link, sem conversa e sem Corrigir (473 ms): `03-ficha-do-mesclado.png`
5. ok: O histórico do contato mostra o mesclado com a situação Mesclado (217 ms): `04-historico-do-contato.png`
6. ok: Estado final no banco (266 ms)

### Estado final observado

Chamado mesclado (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"merged\",\"merged_into_ticket_id\":15}]"
```

Chamado original (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"resolved\",\"subject\":\"Comprovante de férias\"}]"
```
