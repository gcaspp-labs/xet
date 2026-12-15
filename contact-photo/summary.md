# Jornada contact-photo: PASSOU

Commit `5a382bd6005e83bacdd894c87741c61af3d9ef3e`, início 2026-12-15T20:03:13.907Z, duração 8 s.

### Passos

1. ok: Preparar setor, contatos e chamados com e sem foto (779 ms)
2. ok: A foto do contato chega aos dados do chamado, e os outros ficam sem foto (42 ms)
3. ok: Conversas: a miniatura, as iniciais e o ícone genérico convivem na Fila (583 ms): `01-conversas-foto-iniciais-icone.png`
4. ok: Cabeçalho do chamado: a foto ao lado do nome e a foto grande com Esc (1107 ms): `02-cabecalho-com-foto.png`, `03-foto-grande-pelo-cabecalho.png`
5. ok: Cabeçalho dos outros chamados: iniciais e ícone, sem nada para ampliar (908 ms): `04-cabecalho-com-iniciais.png`, `05-cabecalho-com-icone.png`
6. ok: Contatos: a miniatura, as iniciais e o ícone em cada linha (714 ms): `06-contatos-com-foto.png`, `07-contatos-com-iniciais.png`, `08-contatos-com-icone.png`
7. ok: Ficha do contato: a foto no topo e a foto grande, sem fechar a ficha (2144 ms): `09-ficha-com-foto.png`, `10-foto-grande-pela-ficha.png`
8. ok: Estado final no banco (578 ms)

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
    "name": "5511993914661",
    "has_photo": false,
    "checked": true,
    "checked_recently": true
  },
  {
    "name": "Com Foto 993909038",
    "has_photo": true,
    "checked": true,
    "checked_recently": true
  },
  {
    "name": "Sem Foto 993911146",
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
