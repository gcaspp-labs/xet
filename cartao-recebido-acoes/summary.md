# Jornada cartao-recebido-acoes: PASSOU

Commit `f03c7a7b9764ef30615e454ef93bf71ee1c7d6a3`, início 2026-12-09T19:20:36.906Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgão, contato salvo e um cartão recebido (605 ms)
2. ok: O cartão recebido mostra copiar e, por telefone, Salvar contato e Novo chamado (236 ms): `01-acoes-no-cartao.png`
3. ok: Salvar contato abre o cadastro preenchido e salva o contato (605 ms): `02-cadastro-preenchido.png`, `03-contato-salvo.png`
4. ok: Novo chamado em número não salvo passa pelo cadastro e envia no setor atual (874 ms): `04-novo-chamado-setor-fixo.png`, `05-chamado-iniciado.png`
5. ok: Novo chamado em número já salvo abre a janela direto, sem seletor de setor (621 ms): `06-numero-salvo-novo-chamado.png`

### Estado final observado

Contato salvo pelo cartão:

```json
[
  {
    "name": "Cartão 036907059",
    "phone": "5511936907059",
    "registered": true
  }
]
```

Chamado iniciado pelo cartão:

```json
[
  {
    "status": "in_progress",
    "sector_id": 1,
    "assignee": "Atendente1 036908158"
  }
]
```
