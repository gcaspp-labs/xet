# Lista de Contatos e Novo chamado pela linha

A tela Contatos mostra os contatos em tabela no computador e em cartões no celular, sem rolagem horizontal, com o nome e as três ações à vista. Cada linha ou cartão abre o Novo chamado com o contato já escolhido, pelo número do setor de quem atende.

As regras de produto estão em `docs/features/directory.md` (regras 32 e 33), `docs/features/start-conversation.md` (regras 1 a 8) e `docs/features/interface.md` (regras 4, 7 e 9).

## Sub-features

- [jornada] No computador, a lista é uma tabela com Contato, Órgão, Setores e módulos e as ações Novo chamado, Histórico e Editar, sem rolagem horizontal.
- [jornada] Abaixo de 1080px de janela a lista vira cartões, com os mesmos dados e as três ações; no celular, nada passa da largura da tela.
- [jornada] O órgão na lista de Contatos mostra o nome em cima e "município · CNPJ" abaixo; sem CNPJ, só o município.
- [jornada] Nos cartões, o painel "Filtros" ordena e a ordem continua no endereço.
- [jornada] Atendente abre o Novo chamado pela linha, com o contato já escolhido, envia pelo setor próprio e o chamado abre em Chamados com a mensagem.
- [jornada] Administrador vê o seletor de setor obrigatório, sem herdar o filtro de Contatos, e trocar o setor mantém o contato escolhido.
- [não coberto] Contato sem telefone, contato sem órgão, contato sem setor e órgão sem CNPJ na lista (`directory.spec.ts`, `start-conversation.spec.ts`).
- [não coberto] Abrir a lista já com chamado no setor e o chamado que surge enquanto a mensagem é escrita (`start-conversation.spec.ts`).
- [não coberto] Os tamanhos de texto Padrão, Grande e Maior pelo menu (`directory.spec.ts` e `accessibility.spec.ts`).

## How to get to it

1. Entre como atendente. O menu tem Contatos.
2. Abra Contatos e busque um dos contatos preparados. No computador a linha mostra o nome, o telefone, o órgão com município e CNPJ, o setor e as três ações.
3. Diminua a janela para menos de 1080px, ou use o celular: os mesmos dados passam a cartões.
4. Clique em Novo chamado na linha. A janela abre com o contato escolhido e o campo Mensagem; envie e o chamado abre em Chamados.
5. Saia e entre como administrador: a mesma janela pede o setor antes de liberar o envio, mantendo o contato escolhido.

## Driving it

```bash
scripts/verify/scripts/drive.sh contatos
```

- Setor, órgãos e contatos vêm da API do administrador (`t.seedSector`, `POST /api/organizations` e `POST /api/contacts`); o CNPJ é fixo e válido, e o banco de cada execução começa vazio.
- O atendente entra por `t.signIn` com 1440px; a mesma sessão muda de tamanho para 1080, 1079, 390 e 1000px.
- Tabela: linhas por `getByRole('row')`; a rolagem horizontal é medida no `[data-slot="table-container"]`. Cartões: `ul[aria-label="Contatos"] > li`, porque os setores dentro do cartão também são uma lista.
- A janela é o `dialog` "Novo chamado"; a mensagem entra pelo textbox "Mensagem" e o envio termina na rota `/chamados/<id>`.
- Nos cartões, o painel "Filtros" (botão com a contagem de ativos) reúne a ordenação e os filtros de Setor, Módulo, Município e Órgão; a ordem só vale depois de Aplicar.
- Para o administrador, a jornada cria uma pessoa com papel `admin` pela API e entra pela tela de login.

## Gotchas

- O ponto de troca é a largura da janela, não a do conteúdo: 1080px mostra tabela e 1079px mostra cartões.
- O CNPJ do órgão aparece formatado (00.000.000/0000-00); o órgão sem CNPJ mostra só o município, sem o separador.
- O cartão tem uma lista de setores dentro; contar `listitem` sem limitar ao filho direto do `ul[aria-label="Contatos"]` soma os setores.
- A janela Novo chamado continua bloqueada: Esc e clique fora não fecham, e a saída é Cancelar.
- O administrador sempre escolhe o setor na janela aberta pela linha, mesmo com um setor filtrado em Contatos.

## Estado final observável

- **Tela:** tabela no computador e cartões no celular, com nome, órgão, setores e as três ações; a janela Novo chamado aberta com o contato escolhido e, no administrador, com o setor obrigatório.
- **`tickets`:** dois chamados no setor preparado, os dois `in_progress`, um com o atendente e outro com o administrador como responsável.
- **`messages`:** a primeira mensagem de cada chamado é exatamente a que foi escrita na janela.
