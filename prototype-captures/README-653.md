# Protótipo #653 — mesclar chamado novo em atendimento encerrado

Branch `prototype/653`, a partir da `prototype/652` (que traz os vários lançamentos da spec #667),
commit do protótipo #652 `8fb2723`. Dados fictícios.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5653
```

`http://localhost:5653/chamados?prototype=653` e use a barra do rodapé. Parâmetros diretos:

`?prototype=653&tela=fila|destino|resolucoes|resultado&variante=A|B|C&estado=ok|sem-destino|enviando|outro-encerrado|cancelar&etapa=editar|confirmar&tema=claro|escuro&captura=1`

`captura=1` esconde a barra de controle. As capturas foram feitas com `frontend/shot653.mjs`
(Playwright), em desktop 1440x1000 e celular 390x844.

## Tela 1 — o × da fila

O × mostra o último atendimento encerrado do mesmo contato, setor e origem, com protocolo, data de
encerramento, assunto, módulo, responsável e a situação dos lançamentos. Na fila não se escolhe
outro destino.

- `653-01-fila-x-A.png` — **A (cartão do destino):** o destino em um cartão, a lista do que vai
  acontecer e, no rodapé, **Cancelar chamado** e **Mesclar com este atendimento**.
- `653-01-fila-x-B.png` — **B (duas opções lado a lado):** de um lado "Mesclar com o último
  encerrado", com o destino e os efeitos; do outro "Cancelar chamado", cada um com a sua ação.
- `653-01-fila-x-C.png` — **C (resumo compacto + detalhes):** o destino em uma linha, "Ver detalhes"
  para abrir responsável, origem e lançamentos, e as duas ações no rodapé.
- `653-02-fila-x-C-detalhes.png` — C com os detalhes abertos.
- `653-03-fila-x-sem-destino.png` — sem encerrado: "Nenhum atendimento encerrado para mesclar" e
  só **Cancelar chamado**.
- `653-04-fila-x-enviando.png` — o destino está sendo enviado ao 4R: aviso "Aguarde o envio ao 4R"
  e a mesclagem bloqueada; cancelar continua disponível.
- `653-05-fila-x-outro-encerrado.png` — outro atendimento foi encerrado com a janela aberta: a
  janela continua com o destino que já mostrava (2026-000387).
- `653-06-fila-x-cancelar.png` — **Cancelar chamado** mantém a confirmação atual, com motivo
  opcional.
- `653-20-fila-x-A-celular.png`, `653-20-fila-x-B-celular.png`, `653-20-fila-x-C-celular.png` e
  `653-21-fila-x-sem-destino-celular.png` — o mesmo no celular.
- `653-14-fila-x-A-escuro.png` — tema escuro.

## Tela 2 — mesclar depois de assumir

- `653-07-assumir-destino.png` — o responsável abre **Mesclar em encerrado** na tela do chamado e
  escolhe qualquer encerrado do mesmo contato, setor e origem; o último vem marcado.
- `653-08-assumir-pergunta-resolucoes.png` — depois da escolha, a pergunta "Editar as resoluções?",
  com **Mesclar sem editar** e **Editar resoluções**. A quantidade de lançamentos não muda.
- `653-22-assumir-destino-celular.png` — a escolha do destino no celular.

## Edição das resoluções

- `653-09-resolucoes-A.png` — **A (checklist com campos):** todos os lançamentos em ordem, cada um
  com "Editar"; o marcado abre o campo de resolução, com a situação do 4R.
- `653-10-resolucoes-B.png` — **B (manter ou editar):** cada lançamento tem os botões Manter e
  Editar; o que está em edição abre o campo e o resumo conta mantidas e em edição.
- `653-11-resolucoes-C.png` — **C (lista + editor, em três passos):** a lista dos lançamentos à
  esquerda e o editor do escolhido à direita, com "Editar esta resolução" e o passo 2 de 3.
- `653-12-resolucoes-C-confirmar.png` — o passo 3 da C: os lançamentos preservados, a resolução
  editada (antes e depois), a auditoria e os efeitos antes de mesclar.
- `653-23-resolucoes-A-celular.png`, `653-24-resolucoes-B-celular.png` e
  `653-25-resolucoes-C-celular.png` — as três no celular.

## Resultado

- `653-13-resultado.png` — o atendimento de destino continua encerrado, com a conversa do chamado
  novo incorporada, o fim atualizado para o momento da mesclagem, o início intacto, os 3
  lançamentos preservados e o aviso de que nada foi ao 4R nem ao cliente; ao lado, o chamado novo
  como **Mesclado**.
- `653-26-resultado-celular.png` — o resultado no celular, com o aviso da mesclagem no fim da
  conversa.

## Recomendação

**A** para a janela do × (o destino e os efeitos ficam visíveis antes da ação irreversível) e **A**
para as resoluções (o checklist mostra todas as resoluções no lugar e abre só a que vai mudar). O
passo de confirmação da **C** pode entrar depois do A, se o Laboratório quiser mais uma barreira
antes de mesclar.
