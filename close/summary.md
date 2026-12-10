# Jornada close: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:28:19.517Z, duração 10 s.

### Passos

1. ok: Preparar setor conectado com módulos, um órgão e um chamado de número desconhecido (741 ms)
2. ok: Atendente assume o chamado (265 ms)
3. ok: Formulário vazio não encerra e diz o que falta (381 ms): `01-formulario-incompleto.png`
4. ok: Com o contato sem cadastro, o backend recusa o encerramento (947 ms): `02-contato-sem-cadastro.png`
5. ok: Atendente cadastra o contato pelo próprio formulário (486 ms)
6. ok: Fim antes do início é recusado (106 ms)
7. ok: Com tudo certo, encerra e volta a Chamados, com o atendimento no histórico (697 ms): `03-formulario-completo.png`, `04-historico-encerrados.png`
8. ok: Supervisor vê o atendimento no histórico, sem recarregar (139 ms): `05-supervisor-historico.png`
9. ok: Chamado encerrado abre a ficha só leitura e não aceita resposta (543 ms): `06-chamado-encerrado.png`
10. ok: Nova mensagem do cliente abre outro chamado, sem reabrir (431 ms): `07-novo-chamado-na-fila.png`
11. ok: Cancelar pelo X da fila, pela janela de mesclar e sem motivo, dispensa o cadastro (1261 ms): `08-cancelamento-pela-janela.png`, `09-cancelamento-confirmar.png`, `10-cancelado-no-historico.png`, `11-cancelado-sem-motivo.png`
12. ok: A janela de cancelamento salva com o motivo opcional (1356 ms): `12-cancelamento-motivo-opcional.png`
13. ok: Estado final do encerramento no banco (483 ms)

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
  "organization": "Prefeitura 499518041",
  "closed_by": "Atendente1 499517376",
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
    "actor": "Atendente1 499517376"
  },
  {
    "action": "ticket_organization_linked",
    "actor": "Atendente1 499517376"
  },
  {
    "action": "ticket_closed",
    "actor": "Atendente1 499517376"
  }
]
```

Chamado novo depois do encerramento:

```json
{
  "id": 15,
  "status": "queued"
}
```
