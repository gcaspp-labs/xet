# Jornada filtro-setor-chamados: PASSOU

Commit `6d49cd0f399ce3471667d79f107c2953181f2b01`, início 2026-12-17T00:42:19.096Z, duração 10 s.

### Passos

1. ok: Preparar dois setores ativos com fila, atendimento e pendente, e um setor inativo (1857 ms)
2. ok: Em Todos os setores, a tela junta os setores ativos e esconde o inativo (207 ms): `01-todos-os-setores.png`
3. ok: Escolher o setor A estreita a tela e escreve ?setor sem entrada nova no histórico (432 ms): `02-setor-a.png`
4. ok: Recarregar mantém o setor e o seletor (450 ms): `03-recarregado-no-setor-a.png`
5. ok: Entrada direta pelo endereço com o setor abre o filtro já escolhido (417 ms): `04-deep-link-setor-b.png`
6. ok: Voltar e avançar do navegador por navegações reais trocam o setor e o seletor (1048 ms): `05-voltar-setor-a.png`, `06-avancar-setor-b.png`
7. ok: Abrir um chamado de outro setor troca o filtro para o setor dele sem entrada nova no histórico (778 ms): `07-chamado-de-outro-setor.png`
8. ok: Sair do chamado com Esc volta com o setor e sem a aba no endereço (177 ms): `08-saida-do-chamado.png`
9. ok: Trocar o seletor com o chamado aberto não fecha nem muda o setor dele (854 ms): `09-seletor-com-chamado-aberto.png`
10. ok: Sair do filtro (Todos os setores) limpa ?setor sem entrada nova no histórico (685 ms): `10-todos-os-setores-de-novo.png`
11. ok: Em Todos os setores, abrir um chamado não muda o filtro (267 ms): `11-todos-setores-chamado-sem-filtro.png`
12. ok: ?aba=pendentes convive com o setor escolhido (406 ms): `12-setor-a-aba-pendentes.png`
13. ok: ?setor inválido ou de setor inexistente cai em Todos os setores (683 ms): `13-setor-inexistente.png`
14. ok: Setor inativo escolhido continua valendo e mostra só os chamados dele (403 ms): `14-setor-inativo.png`
15. ok: Estado final no banco (125 ms)

### Estado final observado

Setores e chamados por situação no banco:

```json
[
  {
    "sector": "Setor 139096784",
    "active": true,
    "status": "queued",
    "n": 1
  },
  {
    "sector": "Setor 139096784",
    "active": true,
    "status": "in_progress",
    "n": 1
  },
  {
    "sector": "Setor 139096784",
    "active": true,
    "status": "pending",
    "n": 1
  },
  {
    "sector": "Setor 139097642",
    "active": true,
    "status": "queued",
    "n": 1
  },
  {
    "sector": "Setor 139097642",
    "active": true,
    "status": "in_progress",
    "n": 1
  },
  {
    "sector": "Setor 139097642",
    "active": true,
    "status": "pending",
    "n": 1
  },
  {
    "sector": "Setor 139098931",
    "active": false,
    "status": "queued",
    "n": 1
  }
]
```
