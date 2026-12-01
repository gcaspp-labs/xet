# Jornada orgao-no-cabecalho: PASSOU

Commit `9c0d1fb764cb405d45e7da7bcab1ee1620666067`, início 2026-12-01T14:46:30.957Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgão, contatos e atendimentos (1339 ms)
2. ok: Chamado com órgão: o cabeçalho mostra nome e órgão na mesma linha (210 ms): `01-chamados-com-orgao.png`
3. ok: No celular, nome e órgão não estouram a largura da tela (87 ms): `02-chamados-celular.png`
4. ok: Sem cadastro o cabeçalho mostra só o nome; com o órgão cadastrado, ele aparece sem recarregar (686 ms): `03-chamados-sem-orgao.png`, `04-chamados-orgao-apos-cadastro.png`
5. ok: Ficha do atendimento encerrado mostra nome e órgão (251 ms): `05-ficha-com-orgao.png`
6. ok: Ficha do cancelado, sem órgão, mostra só o nome (232 ms): `06-ficha-sem-orgao.png`
7. ok: Estado final no banco (113 ms)

### Estado final observado

Chamados do setor da jornada (banco):

```json
"[{\"name\":\"Ana Cadastrada\",\"status\":\"in_progress\",\"organization\":\"Prefeitura 390959855\",\"municipality\":\"Itu\"},{\"name\":\"Bruno Sem Cadastro\",\"status\":\"in_progress\",\"organization\":\"Prefeitura 390959855\",\"municipality\":\"Itu\"},{\"name\":\"Carla Encerrada\",\"status\":\"closed\",\"organization\":\"Prefeitura 390959855\",\"municipality\":\"Itu\"},{\"name\":\"Dora Cancelada\",\"status\":\"closed\",\"organization\":null,\"municipality\":null}]"
```
