# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `f9de2515d4ad1a3f4de7453526e0a2c5aaaa1fc3`, início 2026-12-16T23:24:55.209Z, duração 8 s.

### Passos

1. ok: Preparar setor, um contato com cinco chamados encerrados resolvidos e outro contato na fila (1424 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (29 ms)
3. ok: Assumir o chamado e abrir a aba Histórico com os encerrados resolvidos (502 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1524 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (847 ms): `03-vazio-e-limpar.png`
6. ok: Visualizar abre a janela só de leitura sem trocar de rota e devolve o foco (396 ms): `04-janela-visualizar.png`
7. ok: No celular, a aba entra na fileira do painel, as quatro abas cabem e a janela ocupa a tela (588 ms): `05-celular.png`
8. ok: Trocar de chamado atualiza o contato, limpa a busca e mostra o começo do histórico (867 ms): `06-trocar-de-chamado.png`
9. ok: Estado final no banco (268 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 6,
    "status": "in_progress"
  },
  "setor": "Setor 495210166",
  "orgao": "Prefeitura 495211829"
}
```
