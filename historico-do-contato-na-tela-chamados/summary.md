# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `bc22b581cd6220dfbeff0a460f91362b6edaba09`, início 2026-12-17T08:26:20.188Z, duração 7 s.

### Passos

1. ok: Preparar setor, um contato com cinco chamados encerrados resolvidos e outro contato na fila (1227 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (12 ms)
3. ok: Assumir o chamado e abrir a aba Histórico com os encerrados resolvidos (531 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1488 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (860 ms): `03-vazio-e-limpar.png`
6. ok: Visualizar abre a janela só de leitura sem trocar de rota e devolve o foco (435 ms): `04-janela-visualizar.png`
7. ok: No celular, a aba entra na fileira do painel, as quatro abas cabem e a janela ocupa a tela (598 ms): `05-celular.png`
8. ok: Trocar de chamado atualiza o contato, limpa a busca e mostra o começo do histórico (872 ms): `06-trocar-de-chamado.png`
9. ok: Estado final no banco (281 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 9,
    "status": "in_progress"
  },
  "setor": "Setor 980189861",
  "orgao": "Prefeitura 980190395"
}
```
