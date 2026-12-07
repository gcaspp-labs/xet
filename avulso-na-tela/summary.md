# Jornada avulso-na-tela: PASSOU

Commit `68f1b0c795c5e2743e71802747a61057356795ad`, início 2026-12-07T12:49:19.928Z, duração 8 s.

### Passos

1. ok: Preparar setor, órgão, contato e módulo (1077 ms)
2. ok: A janela de registro se chama "Registrar atendimento avulso" (606 ms): `01-janela-registrar-avulso.png`
3. ok: A API registra o atendimento avulso para a lista (292 ms)
4. ok: A lista mostra a marca Avulso, e o filtro Canal recorta (1370 ms): `02-lista-com-marca-avulso.png`, `03-filtro-avulso-no-endereco.png`
5. ok: Link antigo com ?canal=telefone continua caindo no mesmo filtro (460 ms): `04-link-antigo-telefone.png`
6. ok: A ficha do atendimento avulso não tem conversa e diz "Atendimento" (674 ms): `05-ficha-atendimento-avulso.png`
7. ok: No Dashboard, o filtro de canal se chama Avulso (1428 ms): `06-dashboard-filtro-avulso.png`
8. ok: A janela do × da fila diz que atendimentos avulsos não entram (490 ms): `07-janela-x-da-fila.png`
9. ok: Estado final no banco (168 ms)

### Estado final observado

Registro criado:

```json
{
  "id": 3,
  "protocol": "2026-000003"
}
```

Chamados do setor:

```json
[
  {
    "protocol": "2026-000003",
    "channel": "phone",
    "status": "closed",
    "closure_type": "resolved"
  },
  {
    "protocol": "2026-000004",
    "channel": "whatsapp",
    "status": "queued",
    "closure_type": null
  }
]
```
