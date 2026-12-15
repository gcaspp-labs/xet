# Jornada contact-card: PASSOU

Commit `a869db794afe13fb8443b11c8b3adb6855b4d61d`, início 2026-12-15T07:53:49.395Z, duração 5 s.

### Passos

1. ok: Preparar setor conectado, atendente, órgão e contato cadastrado (532 ms)
2. ok: Cartão recebido só com o nome, iniciais, copiar e o rodapé Conversar | Salvar contato (357 ms): `01-recebido-nao-salvo.png`
3. ok: Cartão de número já salvo mostra o nome do cadastro e só Conversar (59 ms)
4. ok: Conversar em número não salvo abre o cadastro e cancelar não abre Novo chamado (367 ms): `02-conversar-cadastro.png`
5. ok: Salvar contato cadastra e o cartão passa a mostrar o nome do cadastro, sem Salvar (392 ms): `03-depois-de-salvar.png`
6. ok: Vários números: copiar e Conversar abrem a lista de números (652 ms): `04-varios-copiar.png`, `05-varios-conversar.png`
7. ok: Enviar contato mostra a prévia com o rodapé sem ação e o cartão enviado só com o nome (852 ms): `06-previa-enviar-contato.png`, `07-cartao-enviado.png`
8. ok: No celular o cartão cabe no balão e a lista de números abre dentro da tela (303 ms): `08-celular-cartao.png`, `09-celular-lista.png`
9. ok: Estado final no banco (304 ms)

### Estado final observado

Contatos no banco:

```json
[
  {
    "name": "João Cadastro",
    "phone": "5511229398673",
    "registered": true
  },
  {
    "name": "Ana Beatriz Salva",
    "phone": "5511229400924",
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
            "phone": "5511229400924",
            "wa_id": "5511229400924"
          }
        ],
        "organization": "Prefeitura 229397992"
      },
      {
        "name": "João do Cartão",
        "phones": [
          {
            "phone": "5511229398673",
            "wa_id": "5511229398673"
          }
        ],
        "organization": "Prefeitura 229397992"
      },
      {
        "name": "Rafael Lima",
        "phones": [
          {
            "phone": "5511229401713",
            "wa_id": "5511229401713"
          },
          {
            "phone": "5511229402477",
            "wa_id": null
          }
        ],
        "organization": "Prefeitura 229397992"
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
            "phone": "5511229398673",
            "wa_id": null
          }
        ],
        "organization": "Prefeitura 229397992 — Itu"
      }
    ]
  }
]
```
