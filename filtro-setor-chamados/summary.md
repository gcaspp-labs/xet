# Jornada filtro-setor-chamados: PASSOU

Commit `9e5a96c7a9f0b330a6fc4600445d993df3c0ce03`, início 2026-12-14T15:29:41.117Z, duração 13 s.

### Passos

1. ok: Preparar dois setores ativos com fila, atendimento e pendente, e um setor inativo (2377 ms)
2. ok: Em Todos os setores, a tela junta os setores ativos e esconde o inativo (223 ms): `01-todos-os-setores.png`
3. ok: Escolher o setor A estreita a tela e escreve ?setor sem entrada nova no histórico (495 ms): `02-setor-a.png`
4. ok: Recarregar mantém o setor e o seletor (603 ms): `03-recarregado-no-setor-a.png`
5. ok: Entrada direta pelo endereço com o setor abre o filtro já escolhido (548 ms): `04-deep-link-setor-b.png`
6. ok: Voltar e avançar do navegador por navegações reais trocam o setor e o seletor (1607 ms): `05-voltar-setor-a.png`, `06-avancar-setor-b.png`
7. ok: Abrir um chamado de outro setor troca o filtro para o setor dele sem entrada nova no histórico (1032 ms): `07-chamado-de-outro-setor.png`
8. ok: Sair do chamado com Esc volta com o setor e sem a aba no endereço (211 ms): `08-saida-do-chamado.png`
9. ok: Trocar o seletor com o chamado aberto não fecha nem muda o setor dele (936 ms): `09-seletor-com-chamado-aberto.png`
10. ok: Sair do filtro (Todos os setores) limpa ?setor sem entrada nova no histórico (883 ms): `10-todos-os-setores-de-novo.png`
11. ok: Em Todos os setores, abrir um chamado não muda o filtro (307 ms): `11-todos-setores-chamado-sem-filtro.png`
12. ok: ?aba=pendentes convive com o setor escolhido (508 ms): `12-setor-a-aba-pendentes.png`
13. ok: ?setor inválido ou de setor inexistente cai em Todos os setores (911 ms): `13-setor-inexistente.png`
14. ok: Setor inativo escolhido continua valendo e mostra só os chamados dele (513 ms): `14-setor-inativo.png`
15. ok: Estado final no banco (181 ms)

### Estado final observado

Setores e chamados por situação no banco:

```json
[
  {
    "sector": "Setor 181117809",
    "active": true,
    "status": "queued",
    "n": 1
  },
  {
    "sector": "Setor 181117809",
    "active": true,
    "status": "in_progress",
    "n": 1
  },
  {
    "sector": "Setor 181117809",
    "active": true,
    "status": "pending",
    "n": 1
  },
  {
    "sector": "Setor 181118928",
    "active": true,
    "status": "queued",
    "n": 1
  },
  {
    "sector": "Setor 181118928",
    "active": true,
    "status": "in_progress",
    "n": 1
  },
  {
    "sector": "Setor 181118928",
    "active": true,
    "status": "pending",
    "n": 1
  },
  {
    "sector": "Setor 181119356",
    "active": false,
    "status": "queued",
    "n": 1
  }
]
```
