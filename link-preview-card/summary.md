# Jornada link-preview-card: PASSOU

Commit `b79f71bd608729155e84fefe78ee9cd5365a4ec8`, início 2026-11-28T21:49:52.456Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado e um atendente (632 ms)
2. ok: Contato manda um link com prévia e a mensagem entra na fila (301 ms): `01-mensagem-na-fila.png`
3. ok: Atendente assume e vê o cartão dentro do balão, miniatura em cima (674 ms): `02-cartao-com-miniatura.png`
4. ok: Clicar no cartão abre o link em aba nova, sem sair do chamado (201 ms)
5. ok: O cartão continua no tema escuro (591 ms): `03-cartao-tema-escuro.png`
6. ok: Estado final no banco: prévia e miniatura guardadas com a mensagem (121 ms)

### Estado final observado

Prévia da mensagem:

```json
[
  {
    "preview_url": "https://www.exemplo.com/noticia/chuva",
    "preview_title": "Chuva forte deixa bairros de Campinas sem energia",
    "preview_description": "Cerca de 12 mil clientes ficaram sem luz depois do temporal da madrugada.",
    "preview_media_id": 1,
    "miniatura": 1
  }
]
```
