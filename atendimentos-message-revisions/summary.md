# Jornada atendimentos-message-revisions: PASSOU

Commit `b25937fa6b5f4ab5b6fc626fbeb25d8aa53158a0`, início 2026-12-15T12:26:34.529Z, duração 7 s.

### Passos

1. ok: Preparar um atendimento encerrado com mensagens editadas e excluídas (1320 ms)
2. ok: O atendimento encerrado abre em Atendimentos e mostra o conteúdo preservado (754 ms): `01-atendimento-com-conteudo-preservado.png`
3. ok: Somente leitura: nenhuma ação de alterar, restaurar ou reenviar (72 ms)
4. ok: As versões da mensagem do XET por teclado, com a exclusão só no XET (454 ms): `02-versoes-da-mensagem-do-xet.png`
5. ok: Duas sessões: a edição e a exclusão externas atualizam a ficha e as versões abertas, sem recarregar (2538 ms): `03-edicao-externa-em-duas-sessoes.png`, `04-segunda-sessao-edicao-externa.png`, `05-exclusao-externa-em-duas-sessoes.png`, `06-segunda-sessao-exclusao-externa.png`
6. ok: Recarregar mantém o conteúdo, as etiquetas e as versões (426 ms)
7. ok: Estado final no banco (677 ms)

### Estado final observado

Mensagens do atendimento:

```json
"[{\"id\":11,\"external_message_id\":\"VERIFY-594533044\",\"body\":\"Preciso do boleto de novembro\",\"edited\":true,\"deletion_scope\":\"everyone\",\"deletion_origin\":\"customer\"},{\"id\":12,\"external_message_id\":\"fake-msg-bd1dd89e-4758-44b4-8eb5-2e44ff511a00\",\"body\":\"*Atendente1 594530928:*\\nSegue o boleto de outubro\",\"edited\":true,\"deletion_scope\":\"local\",\"deletion_origin\":\"agent\"}]"
```

Versões da mensagem 11:

```json
"[{\"kind\":\"original\",\"origin\":\"customer\",\"body\":\"Preciso do boleto de setembro\"},{\"kind\":\"edit\",\"origin\":\"customer\",\"body\":\"Preciso do boleto de outubro\"},{\"kind\":\"edit\",\"origin\":\"customer\",\"body\":\"Preciso do boleto de novembro\"},{\"kind\":\"deletion\",\"origin\":\"customer\",\"body\":null}]"
```

Versões da mensagem 12:

```json
"[{\"kind\":\"original\",\"origin\":\"agent\",\"body\":\"*Atendente1 594530928:*\\nSegue o boleto de setembro\"},{\"kind\":\"edit\",\"origin\":\"agent\",\"body\":\"*Atendente1 594530928:*\\nSegue o boleto de outubro\"},{\"kind\":\"deletion\",\"origin\":\"agent\",\"body\":null}]"
```

Chamado:

```json
"{\"status\":\"closed\",\"closure_type\":\"resolved\"}"
```
