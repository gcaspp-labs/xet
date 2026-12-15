# Jornada verificacao-882: PASSOU

Commit `47e0cd3ba09e60d934edbaf96daf58bed02a343d`, início 2026-12-15T18:26:45.017Z, duração 7 s.

### Passos

1. ok: Preparar setores, contatos e chamado aberto com outra pessoa (1698 ms)
2. ok: Conversar no cartão do chat com chamado de outra pessoa só avisa, sem abrir a janela nem mudar a URL (933 ms): `01-conversar-outra-pessoa.png`
3. ok: Novo chamado pela linha de Contatos com chamado de outra pessoa só avisa, sem abrir a janela (674 ms): `02-contatos-outra-pessoa.png`
4. ok: Administrador vê o aviso dentro da janela no setor ocupado, e trocar para setor livre tira o aviso e libera o Enviar (2365 ms): `03-administrador-setor-ocupado.png`, `04-administrador-setor-livre.png`
5. ok: Estado final no banco (364 ms)

### Estado final observado

Chamados do setor ocupado (banco):

```json
[
  {
    "id": 3,
    "protocol": "2026-000003",
    "status": "in_progress",
    "assignee": "Supervisor 205018476",
    "contact": "Davi Alvo 205021653"
  },
  {
    "id": 4,
    "protocol": "2026-000004",
    "status": "queued",
    "assignee": null,
    "contact": "Clara Remetente 205021653"
  }
]
```

Mensagens enviadas do atendente para o contato alvo (banco):

```json
[
  {
    "total": 0
  }
]
```
