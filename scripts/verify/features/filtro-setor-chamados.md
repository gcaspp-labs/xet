# Filtro de setor em Chamados

O administrador escolhe um setor no seletor **Setor:** do topo de Chamados, e a escolha filtra a página inteira (Meus chamados, Fila, Pendentes e os números das abas), guardada no `?setor=` do endereço (regra 22 de [queue.md](../../../docs/features/queue.md), junto das regras 19, 21, 23 e 41). A troca de comportamento da spec #816 entrou na PR #827 (#819): o filtro lê o endereço do router, e o endereço só é escrito na escolha do seletor e ao alinhar um chamado de outro setor.

## Sub-features

- [jornada] Em Todos os setores, a tela junta os setores ativos (Meus chamados, Fila, Pendentes e os números das abas) e não mostra os chamados do setor inativo.
- [jornada] Escolher um setor no seletor estreita a tela inteira e escreve `?setor=<id>` no endereço, sem entrada nova no histórico.
- [jornada] Recarregar mantém o setor e o seletor.
- [jornada] Entrada direta pelo endereço com `?setor` (deep link) abre já no setor escolhido.
- [jornada] Voltar e avançar do navegador por navegações reais de endereço trocam o setor e o seletor juntos.
- [jornada] Abrir um chamado de outro setor troca o filtro para o setor dele, sem entrada nova no histórico; em Todos os setores, abrir um chamado não muda o filtro.
- [jornada] Sair do chamado com Esc volta para `/chamados` com o `?setor` do filtro e sem `?aba`.
- [jornada] Trocar o seletor com um chamado aberto não fecha o chamado nem muda o setor dele.
- [jornada] Sair do filtro (Todos os setores) limpa o `?setor` sem entrada nova no histórico e devolve todas as listas.
- [jornada] `?aba=pendentes` convive com o setor escolhido: abre na aba Pendentes e só lista os pendentes daquele setor.
- [jornada] `?setor` inválido ou de setor inexistente cai em Todos os setores e o valor fica no endereço.
- [jornada] Setor inativo escolhido no endereço continua valendo e mostra a Fila dele.
- [não coberto] Atendente e supervisor não veem o seletor nem escrevem `?setor` no endereço, e o atendente vê só o próprio setor (`frontend/e2e/conversas-setor.spec.ts`).
- [não coberto] O Novo chamado aberto com um setor escolhido mantém o setor no endereço do chamado criado, e a janela não oferece setor inativo (`frontend/e2e/conversas-setor.spec.ts`, `frontend/e2e/conversas-nova.spec.ts`).
- [não coberto] As abas no celular mostram as contagens só do setor escolhido (`frontend/e2e/conversas-setor.spec.ts`).
- [não coberto] Sair do chamado por encerrar, devolver à fila, transferir ou cancelar volta com `?setor` no mesmo setor (`frontend/e2e/conversas-setor.spec.ts`).

## How to get to it

1. Entre como administrador e abra **Chamados** no menu Helpdesk. O seletor **Setor:** aparece no topo, em **Todos os setores**.
2. Escolha um setor no seletor: Meus chamados, Fila, Pendentes e os números das abas passam a mostrar só o setor, e `?setor=<id>` entra no endereço.
3. Recarregue, abra outro endereço com `?setor` e use Voltar e Avançar do navegador: o seletor e a tela acompanham o endereço.
4. Abra um chamado, troque o seletor com ele aberto e pressione Esc: o chamado continua no setor dele e a saída volta com `?setor`.
5. Volte a **Todos os setores** no seletor e abra `/chamados?setor=...&aba=pendentes`, um `?setor` inválido e um setor inativo.

## Driving it

```bash
scripts/verify/scripts/drive.sh filtro-setor-chamados
```

- O administrador entra com as credenciais da execução (`VERIFY_APP_ADMIN_EMAIL` e `ADMIN_PASSWORD`), como em `chave-automatico`.
- O seletor é `getByRole('combobox', { name: 'Setor', exact: true })`; as opções são `getByRole('option', { name: <nome do setor>, exact: true })`, e a saída do filtro é `'Todos os setores'`. As abas mostram a contagem no nome acessível (`Fila, N a assumir`, `Pendentes, N para retomar`).
- `mineOf`, `panelOf` e `myTicketsOf` (nav `Meus chamados`) vêm de `scripts/journey-lib.mjs`. Os chamados da fila são preparados por `t.phone(setor.id).receive(...)`; os de atendimento e pendente são assumidos e marcados pela API do administrador (`t.admin`), para ficarem em "Meus chamados" dele.
- O setor inativo é preparado com `UPDATE sectors SET active = false` no banco da execução, como a pausa do `chave-automatico`; não há rota de desativação.
- `history.length` antes e depois de cada ação prova o `replace` (mesmo tamanho) contra a navegação real (mais um).

## Gotchas

- O filtro do administrador vive só no `?setor=` do endereço: a escolha no seletor e o alinhamento ao abrir um chamado de outro setor usam `replace`; só navegações reais (link e endereço digitado) empilham entrada no histórico. Por isso o voltar/avançar da jornada usa dois `page.goto` reais em vez do seletor.
- Abrir um chamado de outro setor com o filtro escolhido só acontece fora da lista filtrada (link antigo ou endereço com `?setor` de outro setor); a jornada navega para o endereço do chamado de B com `?setor` de A e confere o filtro alinhado a B. Em Todos os setores, abrir um chamado não escreve `?setor`.
- Um `?setor` inválido ou de setor inexistente mostra Todos os setores, mas o valor fica no endereço até a próxima navegação ou filtragem; a jornada confere que o endereço mantém o parâmetro.
- Com Todos os setores, a Fila, os Pendentes e as contagens escondem o setor inativo; escolhido o setor inativo explicitamente no endereço, a Fila mostra os chamados dele (regra 22 de `queue.md`).
- "Meus chamados" só lista chamados em atendimento atribuídos ao administrador; é por isso que a preparação assume os chamados pela API como o administrador, e não por um atendente.
- A saída com Esc é logo depois de abrir o chamado por um endereço, com o seletor ainda fechado. Com o seletor usado na mesma página, o Esc é ignorado por um problema pré-existente registrado na PR #827, fora do escopo desta jornada; as saídas por encerrar, devolver à fila, transferir e cancelar ficam em `frontend/e2e/conversas-setor.spec.ts`.

## Estado final observável

- **Tela:** capturas de Todos os setores, setor A escolhido e recarregado, deep link e voltar/avançar entre A e B, chamado de outro setor com o filtro alinhado, saída do chamado, troca do seletor com chamado aberto, Todos os setores de novo, chamado aberto sem filtro, aba Pendentes com setor, setor inválido e setor inativo.
- **`sectors`:** os dois setores ativos e o setor inativo (`active = false`).
- **`tickets`:** cada setor ativo com 1 `queued`, 1 `in_progress` (do administrador) e 1 `pending`; o setor inativo com 1 `queued`; o filtro não alterou nenhum chamado.
