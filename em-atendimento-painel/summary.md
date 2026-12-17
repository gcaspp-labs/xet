# Jornada em-atendimento-painel: PASSOU

Commit `bc22b581cd6220dfbeff0a460f91362b6edaba09`, início 2026-12-17T08:26:16.598Z, duração 3 s.

### Passos

1. ok: Preparar setor com dois chamados em atendimento e um na fila (728 ms)
2. ok: Sem chamado aberto o painel tem Fila, Pendentes e Em atendimento, sem Assuntos (136 ms): `01-painel-sem-chamado.png`
3. ok: Em atendimento lista os chamados com Você, protocolo, órgão e tempo (240 ms): `02-aba-em-atendimento.png`
4. ok: A lista atualiza ao vivo quando um chamado é assumido (249 ms): `03-atualizacao-ao-vivo.png`
5. ok: Com chamado aberto entram as quatro abas e o clique na linha abre a janela sem trocar a rota (597 ms): `04-janela-visualizar.png`
6. ok: Estado final no banco (118 ms)

### Estado final observado

Chamados do setor:

```json
[
  {
    "status": "in_progress",
    "n": 3
  }
]
```
