# Foco por mouse no editor e no envio de contato

Na tela Chamados, o responsável edita uma mensagem e escolhe um contato para enviar pelo mouse com o foco indo para onde ele continua: o campo de edição com o cursor no fim, a prévia do cartão, a linha do contato ao voltar e o compositor ao cancelar (regras 13 e 14 de `interface.md` e regra 40 de `conversation.md`). O foco pelo teclado continua nos testes ponta a ponta, fora desta jornada (#823, spec #816).

## Sub-features

- [jornada] Abrir Editar pelo menu da mensagem deixa o campo focado, com o texto atual e o cursor no fim.
- [jornada] Cancelar a edição pelo mouse devolve o foco ao compositor.
- [jornada] Abrir Enviar contato pelo menu do anexo deixa a busca focada, e escolher um contato deixa a prévia do cartão focada.
- [jornada] Voltar da prévia preserva a busca e devolve o foco à linha do contato; Cancelar fecha a janela e devolve o foco ao compositor.

## How to get to it

1. Na tela Chamados, com o chamado aberto pelo responsável e uma mensagem enviada pelo XET, passe o mouse na mensagem e use Ações da mensagem › Editar.
2. No mesmo chamado, clique em Anexar arquivo e escolha Contato. A janela Enviar contato abre com a busca; escolha um contato cadastrado com telefone na tabela.

## Driving it

```bash
scripts/verify/scripts/drive.sh foco-por-mouse
```

- Mensagem enviada: `getByRole('region', { name: 'Conversa', exact: true }).getByRole('listitem', { name: 'Mensagem enviada' })`; o menu é o botão "Ações da mensagem" dentro dela.
- Edição: campo `getByRole('textbox', { name: 'Editar mensagem' })`, faixa `getByRole('group', { name: 'Editando mensagem' })` e botão Cancelar.
- Envio de contato: janela `getByRole('dialog', { name: 'Enviar contato' })`, busca `getByRole('searchbox', { name: 'Buscar contato' })`, tabela de contatos (linha `getByRole('row', { name })`) e prévia `[data-slot="contact-preview"]`.

## Gotchas

- Os caminhos de foco usam só o mouse; o envio da resposta e o texto da busca são só preparação. O foco é conferido com `toBeFocused()`, e o cursor no fim por `selectionStart` e `selectionEnd`, porque a captura não mostra o cursor piscando.
- Depois de um clique, o Chromium não desenha o anel de foco em elementos focados por script; só para a captura, a jornada força `:focus-visible` no elemento ativo pelo CDP (`CSS.forcePseudoState`) e desfaz logo em seguida. A interação e o estado da tela não mudam.
- O foco pelo teclado fica em `frontend/e2e/message-edit-delete.spec.ts` e `frontend/e2e/send-contact.spec.ts`, não nesta jornada.

## Estado final observável

- **Tela:** depois de cancelar a edição e o envio de contato, a conversa continua com a mensagem enviada "Segue a orientação" e o compositor focado; nenhum cartão de contato foi enviado.
- **`messages`:** duas mensagens no chamado (uma recebida e uma enviada), a enviada sem edição (`edited_at` nulo).
