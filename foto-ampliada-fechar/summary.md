# Jornada foto-ampliada-fechar: PASSOU

Commit `7c7ac18822e5a49d6125a6d303c25907e362d5a9`, início 2026-12-15T20:21:15.864Z, duração 7 s.

### Passos

1. ok: Preparar setor, contato com foto e chamado com imagem (743 ms)
2. ok: A foto do contato chega ao chamado (50 ms)
3. ok: No computador, a foto da conversa fecha com Voltar, X e Esc sem sair do chamado (1517 ms): `01-conversa-desktop-ampliada.png`, `02-conversa-desktop-depois-de-fechar.png`
4. ok: No computador, a foto de perfil fecha com Voltar e X e mantém nome e telefone (895 ms): `03-perfil-desktop-ampliado.png`
5. ok: No celular, a foto da conversa fecha com Voltar, X e o voltar do aparelho (1348 ms): `04-conversa-celular-ampliada.png`, `05-conversa-celular-depois-do-voltar.png`
6. ok: Estado final no banco (347 ms)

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
