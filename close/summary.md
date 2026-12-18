# Jornada close: PASSOU

Commit `56ac94b0fcd3e6f8063e6019ee90c07555456886`, início 2026-12-18T12:41:21.625Z, duração 12 s.

### Passos

1. ok: Preparar setor conectado com módulos, um órgão e um chamado de número desconhecido (818 ms)
2. ok: Atendente assume o chamado (292 ms)
3. ok: Formulário vazio não encerra e diz o que falta (542 ms): `01-formulario-incompleto.png`
4. ok: Com o contato sem cadastro, o backend recusa o encerramento (1441 ms): `02-contato-sem-cadastro.png`
5. ok: Atendente cadastra o contato pelo próprio formulário (700 ms)
6. ok: Fim antes do início é recusado (165 ms)
7. ok: Com tudo certo, encerra e volta a Chamados, com o atendimento no histórico (818 ms): `03-formulario-completo.png`, `04-historico-encerrados.png`
8. ok: Supervisor vê o atendimento no histórico, sem recarregar (126 ms): `05-supervisor-historico.png`
9. ok: Chamado encerrado abre a ficha só leitura e não aceita resposta (746 ms): `06-chamado-encerrado.png`
10. ok: Nova mensagem do cliente abre outro chamado, sem reabrir (448 ms): `07-novo-chamado-na-fila.png`
11. ok: Cancelar pelo X da fila, pela janela de mesclar e sem motivo, dispensa o cadastro (1406 ms): `08-cancelamento-pela-janela.png`, `09-cancelamento-confirmar.png`, `10-cancelado-no-historico.png`, `11-cancelado-sem-motivo.png`
12. ok: A janela de cancelamento salva com o motivo opcional (1427 ms): `12-cancelamento-motivo-opcional.png`
13. ok: Estado final do encerramento no banco (373 ms)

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
  "organization": "Prefeitura 681626765",
  "closed_by": "Atendente1 681625762",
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
    "actor": "Atendente1 681625762"
  },
  {
    "action": "ticket_organization_linked",
    "actor": "Atendente1 681625762"
  },
  {
    "action": "ticket_closed",
    "actor": "Atendente1 681625762"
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
