# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:18.333Z, duração 8 s.

### Passos

1. ok: Preparar setor, um contato com quatro chamados encerrados e outro contato na fila (1770 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (14 ms)
3. ok: Assumir o chamado e abrir a aba Histórico (461 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1503 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (840 ms): `03-vazio-e-limpar.png`
6. ok: Abrir um resultado e voltar para a conversa de onde saiu (563 ms)
7. ok: Trocar de chamado atualiza o contato e limpa a busca (767 ms): `04-trocar-de-chamado.png`
8. ok: No celular, a aba entra na fileira do painel e as quatro abas cabem (261 ms): `05-celular.png`
9. ok: Estado final no banco (499 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 23,
    "status": "in_progress"
  },
  "setor": "Setor 558334403",
  "orgao": "Prefeitura 558335232"
}
```
