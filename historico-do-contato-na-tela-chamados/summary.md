# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `12a7c8a9247946f6ba6ac32de9b3bf7bceba755c`, início 2026-12-16T20:03:24.965Z, duração 7 s.

### Passos

1. ok: Preparar setor, um contato com quatro chamados encerrados e outro contato na fila (1388 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (14 ms)
3. ok: Assumir o chamado e abrir a aba Histórico (429 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1547 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (837 ms): `03-vazio-e-limpar.png`
6. ok: Abrir um resultado e voltar para a conversa de onde saiu (583 ms)
7. ok: Trocar de chamado atualiza o contato e limpa a busca (900 ms): `04-trocar-de-chamado.png`
8. ok: No celular, a aba entra na fileira do painel e as quatro abas cabem (255 ms): `05-celular.png`
9. ok: Estado final no banco (274 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 6,
    "status": "in_progress"
  },
  "setor": "Setor 404965431",
  "orgao": "Prefeitura 404966130"
}
```
