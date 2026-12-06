# Protótipo #653 — mesclar chamado novo em atendimento encerrado (spec #681)

Branch `prototype/653`, a partir da `prototype/652` (commit `8fb2723`), adaptada em 06/12/2026
para a **spec #681 reescrita**: o modelo é o de hoje — o atendimento tem **uma resolução** e **no
máximo um lançamento** no 4R. Nada da spec #667 (vários lançamentos por chamado, adiada) entra no
protótipo. Dados fictícios.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5653
```

`http://localhost:5653/chamados?prototype=653` e use a barra do rodapé. Parâmetros diretos:

`?prototype=653&tela=fila|destino|resolucao|resultado&estado=ok|sem-destino|enviando|outro-encerrado|cancelar&alvo=<protocolo>&lanc=a_lancar|lancado|erro|enviando|sem_lancamento&tema=claro|escuro&captura=1`

`captura=1` esconde a barra de controle. As capturas foram feitas com `frontend/shot653.mjs`
(Playwright), em desktop 1440x1000 e celular 390x844.

## A decisão do Laboratório está preservada

A **versão A** aprovada em 06/12/2026 continua valendo para a janela do × e para a escolha do
destino. O que muda é só o que a spec #681 reescreveu:

- o resumo por estado dos lançamentos (ex.: "1 lançado · 1 a lançar · 1 com erro") virou um **chip
  com a situação única** — Lançado nº 004821, A lançar, Erro, Enviando ou Sem lançamento;
- a edição das resoluções (lista de marcar, `653-09`/`653-23` da versão anterior) virou a edição
  de **uma resolução só**, com a pergunta "Editar a resolução?" antes.

## Tela 1 — o × da fila

O × mostra o último atendimento encerrado do mesmo contato, setor e origem, com protocolo, data de
encerramento, assunto, módulo, responsável e o chip da situação do lançamento. Na fila não se
escolhe outro destino.

- `653-30-fila-x-chip.png` — o destino no cartão, com o chip **A lançar**, a lista do que vai
  acontecer e, no rodapé, **Cancelar chamado** e **Mesclar com este atendimento**.
- `653-31-fila-x-chip-celular.png` — o mesmo no celular.
- `653-32-fila-x-chip-escuro.png` — o mesmo no tema escuro.
- `653-33-fila-x-enviando.png` — o destino está sendo enviado ao 4R: chip **Enviando**, aviso
  "Aguarde o envio ao 4R" e a mesclagem bloqueada; cancelar continua disponível.
- `653-34-fila-x-sem-destino.png` — sem encerrado: "Nenhum atendimento encerrado para mesclar" e
  só **Cancelar chamado**.
- `653-35-fila-x-cancelar.png` — **Cancelar chamado** mantém a confirmação atual, com motivo
  opcional.

## Tela 2 — mesclar depois de assumir

- `653-36-assumir-destino.png` — o responsável abre **Mesclar em encerrado** e escolhe qualquer
  encerrado do mesmo contato, setor e origem; o último vem marcado. Cada destino mostra o chip da
  sua situação: **A lançar**, **Lançado nº 004821**, **Erro** e **Sem lançamento**.
- `653-37-assumir-destino-celular.png` — a escolha do destino no celular.
- `653-38-pergunta-editar-resolucao.png` — depois da escolha, a pergunta "Editar a resolução?", com
  **Cancelar**, **Mesclar sem editar** e **Editar resolução**.

## Edição da resolução, uma só

Um campo com a resolução atual do destino, o chip e o aviso da situação no 4R, o texto sobre
editar sem ter sido o responsável anterior e a auditoria. No rodapé: **Cancelar**, **Mesclar sem
editar** e **Mesclar e editar a resolução**.

- `653-39-resolucao-a_lancar.png` — **A lançar**: "A resolução nova vale para o próximo envio ao
  4R."
- `653-40-resolucao-lancado.png` — **Lançado nº 004821**: "A edição não é reenviada ao 4R."
- `653-41-resolucao-erro.png` — **Erro**: mostra o motivo e "A resolução nova vale para o próximo
  envio ao 4R."
- `653-42-resolucao-sem_lancamento.png` — **Sem lançamento**: nada vai ao 4R, a edição fica só no
  XET.
- `653-43-resolucao-a_lancar-celular.png`, `653-44-resolucao-lancado-celular.png` e
  `653-45-resolucao-erro-celular.png` — as três situações no celular.
- `653-46-resolucao-a_lancar-escuro.png`, `653-47-resolucao-lancado-escuro.png` e
  `653-48-resolucao-erro-escuro.png` — as três no tema escuro.

## Resultado

- `653-49-resultado.png` — o atendimento de destino continua encerrado, com a conversa do chamado
  novo incorporada, o fim atualizado, o início e o lançamento intactos (chip **A lançar** e "o
  lançamento do atendimento não muda com a mesclagem") e o chamado novo como **Mesclado**.
- `653-50-resultado-celular.png` — o resultado no celular.

## Capturas da versão anterior (spec #667)

As capturas `653-01` a `653-26` são da versão aprovada antes da reescrita da spec #681 (três
variantes da janela do × e edição de vários lançamentos). Ficam como histórico; a versão atual é a
de `653-30` a `653-50`.

## Recomendação

Uma variante só, a **A adaptada**: o destino e os efeitos ficam visíveis antes da ação
irreversível, e a edição de uma resolução cabe num campo único. Não propus alternativa porque a
pergunta "Editar a resolução?" com o campo só quando se edita já é a forma mais curta de fazer o
que a spec pede.
