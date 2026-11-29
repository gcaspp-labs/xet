# Foto do contato nas telas

A foto de perfil que o contato usa no WhatsApp aparece na lista de Conversas, no cabeçalho do chamado, na ficha do contato e na tela Contatos. Sem foto, o espaço não fica vazio: o nome vira iniciais e, quando o nome é só o telefone, aparece o ícone genérico de pessoa. No cabeçalho e na ficha, a foto abre maior e fecha com X ou Esc.

As regras de produto da foto são as da spec [#482](https://github.com/gcaspp-labs/xet/issues/482) (Solution e Implementation Decisions); a spec manda documentá-las em `directory.md` e `conversation.md`. O modelo de dados está em `docs/data-model.md` › `contacts`.

## Sub-features

- [jornada] Na lista de Conversas (aba Fila), o contato com foto mostra a miniatura, o contato sem foto mostra as iniciais, e o contato cujo nome é só o telefone mostra o ícone genérico.
- [jornada] Na tela Contatos, cada linha mostra a miniatura, as iniciais ou o ícone, conforme o contato.
- [jornada] No cabeçalho do chamado, a foto aparece ao lado do nome; sem foto, ficam as iniciais ou o ícone, sem nada para ampliar.
- [jornada] Na ficha do contato, aberta pelos Contatos, a foto aparece no topo, com o nome.
- [jornada] A foto grande abre pelo cabeçalho do chamado e pela ficha do contato, mostra o nome do contato e fecha com Esc; aberta pela ficha, o Esc fecha só a foto e deixa a ficha aberta.
- [não coberto] A troca da foto no WhatsApp e a nova busca depois de 24 horas, com o `?v=` novo no endereço da imagem (`contact-photo.spec.ts`).
- [não coberto] A foto grande aberta pelo "Cadastrar contato" da conversa e o foco preso na janela (`contact-photo.spec.ts`).
- [manual] A foto real vinda do WhatsApp, inclusive contato que esconde a foto: depende do WhatsApp real, não do adaptador falso.

## How to get to it

1. Entre como atendente. Um contato com foto, um sem foto e um cujo nome é só o telefone mandaram mensagem; os três chamados estão na Fila.
2. Em Chamados, a Fila mostra as três miniaturas. Clique em "Assumir" no chamado do contato com foto.
3. No cabeçalho do chamado, clique na foto para abrir a foto grande; feche com Esc.
4. Pelo menu, abra Contatos. A busca mostra a foto, as iniciais e o ícone nas linhas.
5. Clique em "Editar" no contato com foto: a ficha mostra a foto no topo; clicar nela abre a foto grande, e o Esc fecha só a foto.

## Driving it

```bash
scripts/verify/scripts/drive.sh contact-photo
```

- O setor, o atendente e os contatos vêm de `t.seedSector()` e `t.customer()`. A foto é definida pelo controle do `fake` (`POST /api/test/messaging/sectors/<setor>/profile-picture`, com `contactId` = telefone + `@s.whatsapp.net`) antes da mensagem, porque é a criação do chamado que busca a foto.
- O contato cujo nome é só o telefone manda a mensagem sem `contactName`; a rota de recepção é chamada direto, porque `t.phone().receive` sempre manda um nome.
- A foto é buscada em segundo plano: a jornada espera a `photoVersion` chegar nos dados dos chamados antes de entrar.
- Fila: `panelOf(page).getByRole('listitem')` filtrado pelo botão "Assumir chamado de <nome>". Miniatura: `getByTestId('contact-avatar')`, com `data-kind` `photo`, `initials` ou `icon`.
- Cabeçalho: `page.locator('header')` filtrado pelo `heading` de nível 1 com o nome; o botão é "Ver foto de <nome>". A foto grande é o `dialog` "Foto de <nome>".
- Contatos: `getByRole('searchbox', { name: 'Buscar contatos' })`, linha por `getByRole('row')`; ficha por "Editar <nome>", no `dialog` "Editar contato".

## Gotchas

- Só imagens geradas pelo `fake`: o repositório é público, e foto real de contato nunca entra em teste nem em captura.
- A foto é buscada quando o chamado é criado, no máximo uma vez a cada 24 horas, e fora da transação do chamado. Uma tela aberta antes da busca só mostra a foto depois de recarregar os dados; por isso a jornada espera a versão antes de entrar.
- Nome que é só o telefone não vira iniciais: o componente trata nome sem nenhuma letra como telefone e mostra o ícone genérico.
- A foto grande dentro da ficha é uma janela sobre outra: o Esc fecha só a foto grande; a ficha continua aberta atrás.
- A foto nas listas não é link nem abre nada; o clique da linha continua sendo o do chamado.
- A consulta do banco no último passo usa `t.sql(consulta, { nome: valor })`, com `:'nome'` no texto da consulta: o psql cita o valor, então um nome com apóstrofo não quebra a consulta.

## Estado final observável

- **Tela:** Fila com a foto, as iniciais e o ícone; cabeçalho do chamado com a foto e a foto grande aberta e fechada; Contatos com as três linhas; ficha do contato com a foto e a foto grande.
- **`contacts`:** o contato com foto tem `photo_external_id` preenchido e os outros dois continuam sem foto; os três têm `photo_checked_at` preenchido pela busca desta execução (dentro da última hora), inclusive os que não têm foto.
- **`tickets`:** os três chamados preparados ficaram em `in_progress`, um por contato.
