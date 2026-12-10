# Jornada historico-do-contato-na-tela-chamados: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:10:11.559Z, duração 8 s.

### Passos

1. ok: Preparar setor, um contato com quatro chamados encerrados e outro contato na fila (1672 ms)
2. ok: Sem chamado aberto a aba Histórico não aparece (17 ms)
3. ok: Assumir o chamado e abrir a aba Histórico (554 ms): `01-aba-historico.png`
4. ok: Buscar o termo e ver o trecho que o backend escolheu (1564 ms): `02-busca-com-trecho.png`
5. ok: Um caractere mantém a lista completa e o vazio limpa a busca (929 ms): `03-vazio-e-limpar.png`
6. ok: Abrir um resultado e voltar para a conversa de onde saiu (600 ms)
7. ok: Trocar de chamado atualiza o contato e limpa a busca (1065 ms): `04-trocar-de-chamado.png`
8. ok: No celular, a aba entra na fileira do painel e as quatro abas cabem (329 ms): `05-celular.png`
9. ok: Estado final no banco (301 ms)

### Estado final observado

Chamados do contato:

```json
{
  "encerrados": 5,
  "aberto": {
    "id": 29,
    "status": "in_progress"
  },
  "setor": "Setor 611559247",
  "orgao": "Prefeitura 611560729"
}
```
