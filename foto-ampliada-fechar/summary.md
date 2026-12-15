# Jornada foto-ampliada-fechar: PASSOU

Commit `5a382bd6005e83bacdd894c87741c61af3d9ef3e`, início 2026-12-15T20:05:22.978Z, duração 8 s.

### Passos

1. ok: Preparar setor, contato com foto e chamado com imagem (667 ms)
2. ok: A foto do contato chega ao chamado (23 ms)
3. ok: No computador, a foto da conversa fecha com Voltar, X e Esc sem sair do chamado (1903 ms): `01-conversa-desktop-ampliada.png`, `02-conversa-desktop-depois-de-fechar.png`
4. ok: No computador, a foto de perfil fecha com Voltar e X e mantém nome e telefone (1252 ms): `03-perfil-desktop-ampliado.png`
5. ok: No celular, a foto da conversa fecha com Voltar, X e o voltar do aparelho (1438 ms): `04-conversa-celular-ampliada.png`, `05-conversa-celular-depois-do-voltar.png`
6. ok: Estado final no banco (431 ms)

### Estado final observado

Chamado preparado (banco):

```json
[
  {
    "status": "in_progress"
  }
]
```

Mensagens do chamado (banco):

```json
[
  {
    "type": "text",
    "has_media": false
  },
  {
    "type": "image",
    "has_media": true
  }
]
```
