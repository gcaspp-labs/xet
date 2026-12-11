# Jornada avisos-navegacao: PASSOU

Commit `47faf8d0d5d1ce6c578ad702738557a85405302d`, início 2026-12-11T23:33:46.767Z, duração 5 s.

### Passos

1. ok: Preparar setor com dois atendentes (904 ms)
2. ok: Preparar os chamados da jornada (354 ms)
3. ok: Atendente com a tela desatualizada vê o chamado na fila (37 ms)
4. ok: Colega assume o chamado pela fila (280 ms)
5. ok: Quem perdeu a disputa vê o aviso no contexto em que falhou (186 ms): `01-aviso-na-fila.png`
6. ok: Abrir outro chamado não mostra o aviso antigo (207 ms): `02-outro-chamado-sem-aviso.png`
7. ok: Voltar e avançar do navegador e o Esc não trazem o aviso (195 ms)
8. ok: Sair para Atendimentos e voltar não mostra o aviso (248 ms)
9. ok: Assumir de novo, depois da falha e da navegação, funciona (319 ms): `03-assumir-de-novo.png`
10. ok: Estado final no banco (179 ms)

### Estado final observado

Chamados e responsáveis:

```json
[
  {
    "phone": "5511026769492",
    "status": "in_progress",
    "assignee": "Atendente2 026768277"
  },
  {
    "phone": "5511026770527",
    "status": "in_progress",
    "assignee": "Atendente1 026768277"
  },
  {
    "phone": "5511026771056",
    "status": "in_progress",
    "assignee": "Atendente1 026768277"
  }
]
```
