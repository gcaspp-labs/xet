# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `e9343cb6839308fd75006d6fe111c3739f6e8d47`, início 2026-12-17T11:15:20.633Z, duração 9 s.

### Passos

1. ok: Preparar setor, um contato com cinco chamados encerrados resolvidos e outro contato na fila (1696 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (14 ms)
3. ok: Assumir o chamado e abrir a aba Histórico com os encerrados resolvidos (582 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1500 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (940 ms): `03-vazio-e-limpar.png`
6. ok: Visualizar abre a janela só de leitura sem trocar de rota e devolve o foco (540 ms): `04-janela-visualizar.png`
7. ok: No celular, a aba entra na fileira do painel, as quatro abas cabem e a janela ocupa a tela (618 ms): `05-celular.png`
8. ok: Trocar de chamado atualiza o contato, limpa a busca e mostra o começo do histórico (894 ms): `06-trocar-de-chamado.png`
9. ok: Estado final no banco (334 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 9,
    "status": "in_progress"
  },
  "setor": "Setor 120634788",
  "orgao": "Prefeitura 120635901"
}
```
