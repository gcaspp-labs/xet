# Jornada baixar-foto-ampliada: PASSOU

Commit `c296526510b19a0c9d96b511d70b704bd6136d40`, início 2026-12-15T23:55:18.942Z, duração 9 s.

### Passos

1. ok: Preparar setor, órgão, contato com foto e chamado com duas fotos (1333 ms)
2. ok: Abrir o visualizador e baixar a primeira foto pelo nome do arquivo (1067 ms): `01-visualizador-baixar-janeiro.png`
3. ok: Navegar para a segunda foto e a pílula passar a baixar a nova seleção (664 ms): `02-visualizador-baixar-fevereiro.png`
4. ok: A pílula é alcançável pelo teclado com foco visível no computador e no celular (1345 ms): `03-visualizador-foco-baixar.png`, `04-celular-visualizador-foco-baixar.png`
5. ok: A foto de perfil ampliada não tem Baixar (502 ms): `05-perfil-sem-baixar.png`
6. ok: Na ficha de Atendimentos, quem só lê baixa a foto selecionada (2261 ms): `06-ficha-visualizador-baixar.png`
7. ok: Estado final no banco (358 ms)

### Estado final observado

Mensagens do chamado:

```json
[
  {
    "type": "image",
    "body": null,
    "tem_midia": true
  },
  {
    "type": "image",
    "body": null,
    "tem_midia": true
  }
]
```

Situação do chamado:

```json
[
  {
    "status": "closed"
  }
]
```
