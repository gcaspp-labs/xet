# Jornada ficha-foto-contato: PASSOU

Commit `0d0b1d4b3c67aba13a0ad8b2e878fb898c2c2bb3`, início 2026-11-29T10:53:29.201Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado, órgão e contatos, com a foto de um deles no WhatsApp simulado (685 ms)
2. ok: A foto do WhatsApp chega ao contato quando o chamado é criado (352 ms)
3. ok: Atendente abre a ficha pela tela Contatos e vê a foto no topo (619 ms): `01-ficha-com-foto.png`
4. ok: Clicar na foto abre a foto grande (179 ms): `02-foto-grande.png`
5. ok: O Esc fecha a foto grande e deixa a ficha aberta (133 ms): `03-ficha-de-volta.png`
6. ok: Salvar continua igual e a foto não muda (692 ms): `04-contato-salvo.png`
7. ok: Sem foto, a ficha mostra as iniciais, sem lupa (553 ms): `05-ficha-sem-foto.png`
8. ok: A ficha do "Cadastrar contato" do chamado mostra a foto (549 ms): `06-cadastrar-contato-com-foto.png`
9. ok: Na janela bloqueada, o Esc fecha a foto grande mas não a ficha (312 ms): `07-foto-grande-no-chamado.png`, `08-ficha-bloqueada-aberta.png`
10. ok: Estado final no banco (231 ms)

### Estado final observado

Foto no contato:

```json
[
  {
    "id": 1,
    "tem_foto": true
  },
  {
    "id": 2,
    "tem_foto": false
  },
  {
    "id": 3,
    "tem_foto": true
  }
]
```

Contatos da jornada:

```json
[
  {
    "id": 1,
    "name": "Renata Ficha",
    "tem_foto": true
  },
  {
    "id": 2,
    "name": "Sandro Ficha",
    "tem_foto": false
  },
  {
    "id": 3,
    "name": "Clara Chamado",
    "tem_foto": true
  }
]
```

Chamados do setor:

```json
[
  {
    "id": 1,
    "status": "queued"
  },
  {
    "id": 2,
    "status": "queued"
  },
  {
    "id": 3,
    "status": "queued"
  }
]
```
