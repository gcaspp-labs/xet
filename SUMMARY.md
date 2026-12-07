# Verification run-20261207-084443

Commit: c7e4a6d96d9bf50940cde28e4b3642d76f9dce1c. Worktree: clean. Level: journeys.

Jornada provisória só desta PR, em `mesclar-editar-resolucao.mjs` na pasta da execução: o fluxo
`mesclar-novo-em-encerrado` ainda não está no mapa, e a jornada durável fica na #686
(`scripts/verify/` é área sensível). Ela ficou fora do commit.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| mesclar-editar-resolucao (provisória) | proved | mesclar-editar-resolucao |

## Comparison with the design

- A pergunta "Editar a resolução?" segue a captura `653-38`: Cancelar, Mesclar sem editar e Editar
  resolução, com o cartão do destino e o quadro "O que a edição muda". O cartão reusa o da Fila
  (#683), então mostra também o responsável, que o protótipo compacto não trazia.
- A edição segue `653-39` a `653-48`: Destino com protocolo, encerramento e a marca Encerrado; o
  campo com a resolução atual; a Situação no 4R com o chip e o aviso de cada situação; os textos da
  auditoria e do que não é reenviado; rodapé Cancelar, Mesclar sem editar e Mesclar e editar a
  resolução. A largura ficou em 640 px, como o protótipo, para o rodapé caber numa linha.
- A janela é de ação e continua travada, sem X e com Esc bloqueado, como a janela do #684; o
  protótipo mostra o X.
- Nesta execução o destino estava Sem lançamento. A lançar, Lançado, Erro e Enviando ficam provados
  no e2e `a edição avisa o efeito em cada situação do lançamento` (capturas de tela no CI, sem
  execução de app próprio).

## Not proved

- O lançamento real no 4R com a resolução nova: o adaptador é falso; fica como verificação manual
  depois do deploy.
- O destino nas situações A lançar, Lançado, Erro e Enviando nesta instância: coberto pelo e2e.
- O WhatsApp real, como em todas as jornadas.

## Errors in the log

none
