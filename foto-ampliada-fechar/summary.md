# Jornada foto-ampliada-fechar: PASSOU

Commit `0a863fe0ca179c1cf68fca8be1f5934230adc821`, início 2026-12-15T20:27:50.748Z, duração 7 s.

### Passos

1. ok: Preparar setor, contato com foto e chamado com imagem (808 ms)
2. ok: A foto do contato chega ao chamado (43 ms)
3. ok: No computador, a foto da conversa fecha com Voltar, X e Esc sem sair do chamado (1592 ms): `01-conversa-desktop-ampliada.png`, `02-conversa-desktop-depois-de-fechar.png`
4. ok: No computador, a foto de perfil fecha com Voltar e X e mantém nome e telefone (773 ms): `03-perfil-desktop-ampliado.png`
5. ok: No celular, a foto da conversa fecha com Voltar, X e o voltar do aparelho (1348 ms): `04-conversa-celular-ampliada.png`, `05-conversa-celular-depois-do-voltar.png`
6. ok: Estado final no banco (365 ms)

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
