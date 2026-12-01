# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `6151e62512f5cc02711b3e90fb81c3ef8439ad05`, início 2026-12-01T17:52:54.840Z, duração 5 s.

### Passos

1. ok: Preparar setor, um contato com quatro chamados encerrados e outro contato na fila (536 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (60 ms)
3. ok: Assumir o chamado e abrir a aba Histórico (266 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1031 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (735 ms): `03-vazio-e-limpar.png`
6. ok: Abrir um resultado e voltar para a conversa de onde saiu (461 ms)
7. ok: Trocar de chamado atualiza o contato e limpa a busca (612 ms): `04-trocar-de-chamado.png`
8. ok: No celular, a aba entra na fileira do painel e as quatro abas cabem (148 ms): `05-celular.png`
9. ok: Estado final no banco (116 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 4,
  "aberto": {
    "id": 5,
    "status": "in_progress"
  },
  "setor": "Setor 574841839",
  "orgao": "Prefeitura 574842180"
}
```
