# Consultar chamados em Atendimentos

Atendimentos é o histórico dos chamados encerrados: a pessoa busca, filtra, ordena e abre a ficha só leitura de cada um.

## Sub-features

- [jornada] A tabela traz só chamados encerrados (encerrado, cancelado e transferido), do mais recente ao mais antigo; o chamado ainda aberto não aparece nela (aparece no bloco Ao vivo acima).
- [jornada] A situação distingue Encerrado, Cancelado e Transferido, com o setor de destino ("para <setor>").
- [jornada] O atendente não tem filtro de Setor nem de Canal nem botão de novo chamado.
- [jornada] Busca por texto sem acentos e maiúsculas; filtros no menu do cabeçalho de cada coluna (texto com "contém", lista com caixa de seleção e busca, período com atalhos e de/até) valem em Aplicar, com funil destacado e etiqueta acima da tabela com ✕.
- [jornada] Módulo e Assunto são valores da lista: o chamado aparece quando o valor escolhido é um dos dele, uma vez só.
- [jornada] Período (Hoje, Datas, Todo o período) no menu da coluna Data e a mensagem "Nenhum chamado encontrado." quando nada bate.
- [jornada] Escolher Crescente ou Decrescente no menu da coluna ordena e guarda a ordem no endereço; recarregar mantém busca e ordem.
- [jornada] Clicar na linha abre a ficha só leitura em `/atendimentos/<id>`, e voltar devolve a lista.
- [jornada] No celular, o botão Filtros mostra a contagem de ativos e abre o painel que filtra por módulo.
- [jornada] O administrador vê a coluna Setor, com Responsável e Módulos travados até escolher um setor; trocar de setor limpa os dois.
- [jornada] Pela API, o filtro de situação traz só a situação escolhida, um filtro desconhecido responde 400, e o atendente pedindo outro setor recebe 403.
- [não coberto] Paginação, ordem pelas demais colunas e correção do atendimento na ficha (`atendimentos.spec.ts`, `correction.spec.ts`).
- [não coberto] Abas Detalhes e Histórico da ficha e o chamado anterior de uma transferência (`ficha-atendimento.spec.ts`; o chamado anterior também está em `transfer`).

## How to get to it

1. Entre como atendente (ou administrador) e escolha "Atendimentos" no menu Helpdesk.
2. A lista abre com os encerrados mais recentes. Use a busca e os menus do cabeçalho das colunas para filtrar e ordenar.
3. Clique numa linha para abrir a ficha; no celular, o botão Filtros abre o painel com as mesmas colunas.

## Driving it

```bash
scripts/verify/scripts/drive.sh consult-closed-tickets
```

- Os chamados encerrados vêm de sessões de API das pessoas do setor (`t.apiAs`): assumir, encerrar, cancelar e transferir. Isso é preparação; o que a jornada prova é a tela.
- Linhas: `getByRole('table', { name: 'Atendimentos' }).locator('tbody').getByRole('row')`. Busca: `getByRole('searchbox', { name: 'Buscar chamados' })`.
- Menu da coluna: `getByRole('table', { name: 'Atendimentos' }).getByRole('button', { name, exact: true })`. As opções de lista são `getByRole('checkbox', { name })`, a busca da lista é `getByRole('searchbox', { name: 'Buscar valor de <coluna>' })`, a ordem são `getByRole('radio', { name: 'Crescente' | 'Decrescente', exact: true })` e os botões do rodapé são **Limpar** e **Aplicar**.
- Etiquetas acima da tabela: `getByRole('button', { name: 'Remover filtro <coluna>' })`.
- Celular: `getByRole('button', { name: /^Filtros/ })` abre o diálogo `getByRole('dialog', { name: 'Filtros' })`, com as colunas em acordeão.
- A linha tem um link que se estende sobre ela; a jornada clica numa célula da linha.

## Gotchas

- Com um menu aberto, feche com `Escape` antes de olhar as linhas. Com a lista vazia o cabeçalho some: para tirar o filtro, use o ✕ da etiqueta ou **Limpar filtros**.
- O período "Hoje" usa o horário de Brasília, o mesmo das jornadas; um encerramento perto da meia-noite pode mudar de dia.
- O administrador vê chamados de todos os setores do banco da execução: a jornada escolhe o setor antes de contar linhas.
- Responsável e Módulo no endereço só valem com setor; sem setor, a tela os ignora.

## Estado final observável

- **Tela:** a lista, o filtro e a ficha como descritos acima, com as capturas numeradas.
- **`tickets`:** quatro chamados encerrados no setor de origem (um transferido, um cancelado, dois encerrados) e um aberto fora da lista, sem nenhum alterado pela consulta.
- **API:** `GET /api/closed-tickets?situation=cancelled` devolve só o cancelado; `?status=queued` responde 400; `?sectorId=<outro setor>` do atendente responde 403.
