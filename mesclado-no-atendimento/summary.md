# Jornada mesclado-no-atendimento: PASSOU

Commit `32e92fa7507c12feb4ef21c96d720840b9eab102`, início 2026-11-30T22:18:31.661Z, duração 5 s.

### Passos

1. ok: Preparar um atendimento encerrado mesclado num chamado pendente (1409 ms)
2. ok: Atendimentos: o mesclado aparece com a situação Mesclado e o link para o original (357 ms): `01-lista-com-mesclado.png`
3. ok: O link da lista abre o chamado original, já encerrado, em Atendimentos (349 ms): `02-original-em-atendimentos.png`
4. ok: A ficha do mesclado só avisa a mesclagem, com o link, sem conversa e sem Corrigir (708 ms): `03-ficha-do-mesclado.png`
5. ok: O histórico do contato mostra o mesclado com a situação Mesclado (243 ms): `04-historico-do-contato.png`
6. ok: Estado final no banco (397 ms)

### Estado final observado

Chamado mesclado (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"merged\",\"merged_into_ticket_id\":22}]"
```

Chamado original (banco):

```json
"[{\"status\":\"closed\",\"closure_type\":\"resolved\",\"subject\":\"Comprovante de férias\"}]"
```
