# Jornada selector-contato: PASSOU

Commit `11ec2213de21ba61de94b7821ed8a85f3f894893`, início 2026-12-15T01:15:58.223Z, duração 7 s.

### Passos

1. ok: Preparar setor, órgãos, contatos e um chamado na fila (949 ms)
2. ok: Novo chamado abre o seletor em tabela de 880px, com foto, setor e paginação (500 ms): `01-novo-chamado-tabela.png`
3. ok: Filtro de Município no cabeçalho soma com a busca e vira etiqueta removível (923 ms): `02-filtro-municipio-etiqueta.png`
4. ok: Tamanho por página 10/20 e reabrir recomeça o estado (620 ms): `03-paginacao-20.png`
5. ok: No celular o seletor vira cartões com foto e o painel Filtros em acordeão (765 ms): `04-celular-cartoes.png`, `05-celular-painel-filtros.png`, `06-celular-contato-escolhido.png`
6. ok: Registrar atendimento avulso usa a mesma tabela e escolhe o contato com foto (734 ms): `07-atendimento-avulso-tabela.png`, `08-atendimento-avulso-escolhido.png`
7. ok: Enviar contato lista em tabela, sem Novo contato, com prévia e Voltar (1116 ms): `09-enviar-contato-tabela.png`, `10-enviar-contato-previa.png`
8. ok: Estado final no banco (424 ms)

### Estado final observado

Contatos cadastrados do teste:

```json
12
```

Chamado do cliente:

```json
{
  "status": "in_progress"
}
```

Mensagens do chamado:

```json
1
```
