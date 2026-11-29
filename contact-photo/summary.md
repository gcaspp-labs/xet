# Jornada contact-photo: PASSOU

Commit `1f381cd008eec8b1d2a45b48da8cea83ddf28209`, início 2026-11-29T18:23:37.059Z, duração 6 s.

### Passos

1. ok: Preparar setor, contatos e chamados com e sem foto (553 ms)
2. ok: A foto do contato chega aos dados do chamado, e os outros ficam sem foto (33 ms)
3. ok: Conversas: a miniatura, as iniciais e o ícone genérico convivem na Fila (326 ms): `01-conversas-foto-iniciais-icone.png`
4. ok: Cabeçalho do chamado: a foto ao lado do nome e a foto grande com Esc (657 ms): `02-cabecalho-com-foto.png`, `03-foto-grande-pelo-cabecalho.png`
5. ok: Cabeçalho dos outros chamados: iniciais e ícone, sem nada para ampliar (734 ms): `04-cabecalho-com-iniciais.png`, `05-cabecalho-com-icone.png`
6. ok: Contatos: a miniatura, as iniciais e o ícone em cada linha (503 ms): `06-contatos-com-foto.png`, `07-contatos-com-iniciais.png`, `08-contatos-com-icone.png`
7. ok: Ficha do contato: a foto no topo e a foto grande, sem fechar a ficha (1651 ms): `09-ficha-com-foto.png`, `10-foto-grande-pela-ficha.png`
8. ok: Estado final no banco (345 ms)

### Estado final observado

Versões de foto nos chamados:

```json
{
  "comFoto": "fake-photo-1",
  "semFoto": null,
  "soTelefone": null
}
```

Contatos preparados (banco):

```json
[
  {
    "name": "5511617066893",
    "has_photo": false,
    "checked": true,
    "checked_recently": true
  },
  {
    "name": "Com Foto 617061528",
    "has_photo": true,
    "checked": true,
    "checked_recently": true
  },
  {
    "name": "Sem Foto 617063325",
    "has_photo": false,
    "checked": true,
    "checked_recently": true
  }
]
```

Chamados do setor (banco):

```json
[
  {
    "status": "in_progress",
    "n": 3
  }
]
```
