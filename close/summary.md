# Jornada close: PASSOU

Commit `bdc56dea881fdca3b3386a19304fc5b23473f4cf`, início 2026-12-16T10:19:21.061Z, duração 12 s.

### Passos

1. ok: Preparar setor conectado com módulos, um órgão e um chamado de número desconhecido (768 ms)
2. ok: Atendente assume o chamado (296 ms)
3. ok: Formulário vazio não encerra e diz o que falta (484 ms): `01-formulario-incompleto.png`
4. ok: Com o contato sem cadastro, o backend recusa o encerramento (1416 ms): `02-contato-sem-cadastro.png`
5. ok: Atendente cadastra o contato pelo próprio formulário (610 ms)
6. ok: Fim antes do início é recusado (158 ms)
7. ok: Com tudo certo, encerra e volta a Chamados, com o atendimento no histórico (905 ms): `03-formulario-completo.png`, `04-historico-encerrados.png`
8. ok: Supervisor vê o atendimento no histórico, sem recarregar (140 ms): `05-supervisor-historico.png`
9. ok: Chamado encerrado abre a ficha só leitura e não aceita resposta (680 ms): `06-chamado-encerrado.png`
10. ok: Nova mensagem do cliente abre outro chamado, sem reabrir (433 ms): `07-novo-chamado-na-fila.png`
11. ok: Cancelar pelo X da fila, pela janela de mesclar e sem motivo, dispensa o cadastro (1434 ms): `08-cancelamento-pela-janela.png`, `09-cancelamento-confirmar.png`, `10-cancelado-no-historico.png`, `11-cancelado-sem-motivo.png`
12. ok: A janela de cancelamento salva com o motivo opcional (1570 ms): `12-cancelamento-motivo-opcional.png`
13. ok: Estado final do encerramento no banco (384 ms)

### Estado final observado

Chamado cancelado pelo X, sem motivo:

```json
{
  "status": "closed",
  "closure_type": "cancelled",
  "action": "ticket_cancelled",
  "reason": null,
  "contact_registered": false
}
```

Chamado cancelado pela janela, sem motivo:

```json
{
  "status": "closed",
  "closure_type": "cancelled",
  "action": "ticket_cancelled",
  "reason": null
}
```

Chamado encerrado:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Contracheque",
  "resolution": "Enviada a segunda via.",
  "organization": "Prefeitura 361063541",
  "closed_by": "Atendente1 361062913",
  "has_closed_at": true,
  "end_after_start": true,
  "modules": "Folha, Patrimônio"
}
```

Auditoria do encerramento:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 361062913"
  },
  {
    "action": "ticket_organization_linked",
    "actor": "Atendente1 361062913"
  },
  {
    "action": "ticket_closed",
    "actor": "Atendente1 361062913"
  }
]
```

Chamado novo depois do encerramento:

```json
{
  "id": 7,
  "status": "queued"
}
```
