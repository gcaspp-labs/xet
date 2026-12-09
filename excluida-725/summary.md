# Jornada excluida-725: PASSOU

Commit `7ff8af7d18dbd6d52f7aa485e300f85e477c4780`, início 2026-12-09T01:23:00.934Z, duração 3 s.

### Passos

1. ok: Preparar setor conectado com um atendente (416 ms)
2. ok: Mensagem do cliente chega à fila (28 ms)
3. ok: Atendente assume e envia um texto (531 ms): `01-mensagem-enviada-sem-nome.png`
4. ok: Excluir para mim: o balão oculto mostra quem enviou (651 ms): `02-excluida-com-autor-claro.png`
5. ok: Tema escuro mostra a mesma identificação (689 ms): `03-excluida-com-autor-escuro.png`
6. ok: Estado final no banco (148 ms)

### Estado final observado

Mensagem enviada e oculta:

```json
{
  "body": "*Atendente1 380935551:*\nSegue o boleto de setembro",
  "deletion_scope": "local",
  "deletion_origin": "agent",
  "origin": "agent"
}
```
