# Jornada contact-card: PASSOU

Commit `02f647664b6ca82de82005950955a55a494c35d5`, início 2026-12-15T07:43:39.081Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado, atendente, órgão e contato cadastrado (681 ms)
2. ok: Cartão recebido só com o nome, iniciais, copiar e o rodapé Conversar | Salvar contato (332 ms): `01-recebido-nao-salvo.png`
3. ok: Cartão de número já salvo mostra o nome do cadastro e só Conversar (45 ms)
4. ok: Conversar em número não salvo abre o cadastro e cancelar não abre Novo chamado (394 ms): `02-conversar-cadastro.png`
5. ok: Salvar contato cadastra e o cartão passa a mostrar o nome do cadastro, sem Salvar (478 ms): `03-depois-de-salvar.png`
6. ok: Vários números: copiar e Conversar abrem a lista de números (753 ms): `04-varios-copiar.png`, `05-varios-conversar.png`
7. ok: Enviar contato mostra a prévia com o rodapé sem ação e o cartão enviado só com o nome (904 ms): `06-previa-enviar-contato.png`, `07-cartao-enviado.png`
8. ok: No celular o cartão cabe no balão e a lista de números abre dentro da tela (341 ms): `08-celular-cartao.png`, `09-celular-lista.png`
9. ok: Estado final no banco (288 ms)

### Estado final observado

Contatos no banco:

```json
[
  {
    "name": "João Cadastro",
    "phone": "5511619083956",
    "registered": true
  },
  {
    "name": "Ana Beatriz Salva",
    "phone": "5511619085438",
    "registered": true
  }
]
```

Mensagens de contato:

```json
[
  {
    "direction": "inbound",
    "contact_cards": [
      {
        "name": "Ana Beatriz Nunes",
        "phones": [
          {
            "phone": "5511619085438",
            "wa_id": "5511619085438"
          }
        ],
        "organization": "Prefeitura 619082366"
      },
      {
        "name": "João do Cartão",
        "phones": [
          {
            "phone": "5511619083956",
            "wa_id": "5511619083956"
          }
        ],
        "organization": "Prefeitura 619082366"
      },
      {
        "name": "Rafael Lima",
        "phones": [
          {
            "phone": "5511619086633",
            "wa_id": "5511619086633"
          },
          {
            "phone": "5511619087424",
            "wa_id": null
          }
        ],
        "organization": "Prefeitura 619082366"
      }
    ]
  },
  {
    "direction": "outbound",
    "contact_cards": [
      {
        "name": "João Cadastro",
        "phones": [
          {
            "phone": "5511619083956",
            "wa_id": null
          }
        ],
        "organization": "Prefeitura 619082366 — Itu"
      }
    ]
  }
]
```
