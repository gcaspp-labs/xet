# Jornada atendimentos-ao-vivo: PASSOU

Commit `4d97fc445643ac2ef6a53354c53c7c0a328c1172`, início 2026-12-15T22:05:28.381Z, duração 11 s.

### Passos

1. ok: Preparar setores, fila, em atendimento, pendente e encerrado (API) (2154 ms)
2. ok: Atendente abre Atendimentos: bloco entre busca e tabela, abas e contagens (583 ms): `01-bloco-aberto.png`
3. ok: Fila pagina de 5 em 5, mais recentes primeiro, e guarda a página no endereço (809 ms)
4. ok: Assumir na Fila assume, avisa e abre o chamado em Chamados (437 ms): `02-assumido.png`
5. ok: Em atendimento mostra o responsável e a linha de colega abre só leitura (617 ms): `03-em-atendimento.png`
6. ok: Recolher mostra contagens, esconde as listas e sobrevive a recarregar (1066 ms): `04-recolhido.png`
7. ok: Aba no endereço: recarregar mantém e valor desconhecido abre em Fila (1168 ms): `05-aba-pendentes.png`
8. ok: Administrador vê todos os setores e o setor em cada linha (1529 ms): `06-admin-todos-setores.png`
9. ok: No celular o bloco fica acima dos cartões e cabe na largura (605 ms): `07-celular.png`
10. ok: Estado final no banco (563 ms)

### Estado final observado

Chamados do setor de origem por situação (banco):

```json
"[{\"status\":\"queued\",\"n\":5},{\"status\":\"in_progress\",\"n\":2},{\"status\":\"pending\",\"n\":1},{\"status\":\"closed\",\"n\":1}]"
```

Pendente no banco:

```json
"[{\"status\":\"pending\",\"pending_reason\":\"Aguardando documento\"}]"
```

Chamado do outro setor na fila (banco):

```json
"[{\"n\":1}]"
```
