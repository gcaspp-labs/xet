# Jornada close: PASSOU

Commit `8c887fab1cde7db9664d43710240060b61fd2776`, início 2026-12-15T07:57:06.376Z, duração 39 s.

### Passos

1. ok: Preparar setor conectado com módulos, um órgão e um chamado de número desconhecido (583 ms)
2. ok: Atendente assume o chamado (287 ms)
3. ok: Formulário vazio não encerra e diz o que falta (430 ms): `01-formulario-incompleto.png`
4. ok: Com o contato sem cadastro, o backend recusa o encerramento (1160 ms): `02-contato-sem-cadastro.png`
5. ok: Atendente cadastra o contato pelo próprio formulário (516 ms)
6. ok: Fim antes do início é recusado (128 ms)
7. ok: Com tudo certo, encerra e volta a Chamados, com o atendimento no histórico (604 ms): `03-formulario-completo.png`, `04-historico-encerrados.png`
8. ok: Supervisor vê o atendimento no histórico, sem recarregar (121 ms): `05-supervisor-historico.png`
9. ok: Chamado encerrado abre a ficha só leitura e não aceita resposta (569 ms): `06-chamado-encerrado.png`
10. ok: Nova mensagem do cliente abre outro chamado, sem reabrir (353 ms): `07-novo-chamado-na-fila.png`
11. ok: Cancelar pelo X da fila, pela janela de mesclar e sem motivo, dispensa o cadastro (1155 ms): `08-cancelamento-pela-janela.png`, `09-cancelamento-confirmar.png`, `10-cancelado-no-historico.png`, `11-cancelado-sem-motivo.png`
12. ok: A janela de cancelamento salva com o motivo opcional (1123 ms): `12-cancelamento-motivo-opcional.png`
13. ok: Estado final do encerramento no banco (30080 ms)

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
  "organization": "Prefeitura 426378624",
  "closed_by": "Atendente1 426377373",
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
    "actor": "Atendente1 426377373"
  },
  {
    "action": "ticket_organization_linked",
    "actor": "Atendente1 426377373"
  },
  {
    "action": "ticket_closed",
    "actor": "Atendente1 426377373"
  }
]
```

Chamado novo depois do encerramento:

```json
{
  "id": 2,
  "status": "queued"
}
```
