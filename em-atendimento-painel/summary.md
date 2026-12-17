# Jornada em-atendimento-painel: PASSOU

Commit `e9343cb6839308fd75006d6fe111c3739f6e8d47`, início 2026-12-17T11:15:16.260Z, duração 4 s.

### Passos

1. ok: Preparar setor com dois chamados em atendimento e um na fila (997 ms)
2. ok: Sem chamado aberto o painel tem Fila, Pendentes e Em atendimento, sem Assuntos (155 ms): `01-painel-sem-chamado.png`
3. ok: Em atendimento lista os chamados com Você, protocolo, órgão e tempo (221 ms): `02-aba-em-atendimento.png`
4. ok: A lista atualiza ao vivo quando um chamado é assumido (335 ms): `03-atualizacao-ao-vivo.png`
5. ok: Com chamado aberto entram as quatro abas e o clique na linha abre a janela sem trocar a rota (631 ms): `04-janela-visualizar.png`
6. ok: Estado final no banco (160 ms)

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
