# Protótipo #861 — cartão de contato na conversa no estilo do WhatsApp

Ajuste do `ContactCards.tsx` (`ContactCardItem`) usado no chat do chamado, no histórico de
alterações e na prévia de Enviar contato. Uma única versão (proposta), com as cenas de cada
estado. Descartável, fora da main.

## O que muda

- **Mesmo cartão no recebido e no enviado**, sempre sobre `card` com borda `line`: foto (ou
  iniciais) à esquerda, **só o nome** em destaque com o ícone de copiar número ao lado (tooltip
  "Copiar número"), sem número nem órgão; hora do balão embaixo à direita, como já acontece no
  rodapé do balão.
- **Nome mostrado**: se o contato está salvo no XET, o nome do cadastro; se não está, o nome que
  veio no cartão. Ao salvar no protótipo, o nome troca para o do cadastro.
- **Rodapé com botões de texto** separados por um traço: **Conversar** e **Salvar contato**.
  - Contato não salvo: Conversar | Salvar contato.
  - Contato já salvo: o rodapé inteiro vira só **Conversar**.
  - Sem permissão de abrir chamado: só **Salvar contato**; se também já estiver salvo, sem rodapé.
- **Vários telefones num cartão**: um cartão só, sem número nem órgão no corpo; a lista que abre
  ao copiar, Conversar ou Salvar contato continua mostrando os números (com "Salvo").
  - Copiar: com um número copia direto; com mais de um abre a lista "Copiar número", cada linha
    com seu botão de copiar.
  - Conversar e Salvar contato abrem a mesma lista ("Conversar" / "Salvar contato") para escolher
    o número; com um número vão direto. Na lista de Salvar contato, os números já salvos aparecem
    como "Salvo" e não são selecionáveis.
  - O cartão só perde o Salvar contato quando todos os números já estão salvos.
- **Foto**: a do cadastro quando o número está salvo e tem foto; senão as iniciais no círculo
  (`accent-soft` / `accent-strong`), como no `ContactAvatar` do resto do XET.
- **Prévia de Enviar contato e histórico de alterações**: o cartão aparece igual, com o rodapé
  visível e sem ação (não clicável).
- Ação simulada no protótipo: clicar em copiar mostra o toast "Telefone copiado" e registra a
  ação numa linha abaixo da conversa; Conversar e Salvar contato registram o que abririam.

## Como rodar

```bash
make dev-restart
```

Abrir `http://localhost:5473/?prototype=861` (ou `cena=<id>` e `tema=escuro`). A barra flutuante
troca de cena; as setas do teclado também.

Cenas: `nao-salvo`, `salvo-foto`, `sem-permissao-nao-salvo`, `sem-permissao-salvo`, `varios`,
`varios-salvos`, `previa-historico`.

## Capturas

- `861-01-nao-salvo.png` — não salvo, 1 número: só o nome que veio no cartão (recebido e enviado)
- `861-02-tooltip.png` — tooltip "Copiar número" no ícone ao lado do nome
- `861-03-salvo-foto.png` — já salvo, com foto: nome do cadastro (Maria Souza / João Ferreira), rodapé só com Conversar
- `861-04-sem-permissao-nao-salvo.png` — sem permissão de abrir chamado e não salvo: nome do cartão, só Salvar contato
- `861-05-sem-permissao-salvo.png` — sem permissão e já salvo: nome do cadastro, sem rodapé
- `861-06-varios.png` — vários números, não salvo
- `861-07-varios-copiar.png` — lista de copiar número
- `861-08-varios-conversar.png` — lista de Conversar
- `861-09-varios-salvar.png` — lista de Salvar contato
- `861-10-varios-salvos.png` — vários números, todos salvos: nome do cadastro, só Conversar
- `861-11-varios-salvos-copiar.png` — copiar com todos salvos continua abrindo a lista
- `861-12-previa-historico.png` — prévia de Enviar contato (não salvo, nome do cartão) e histórico de alterações (salvo, nome do cadastro)
- `861-13-celular.png` — celular 390×844, não salvo
- `861-14-celular-lista.png` — celular 390×844, lista de Conversar aberta
- `861-15-escuro.png` — tema escuro
