## Protótipo — aguardando aprovação

**Branch:** [`prototype/160`](https://github.com/gcaspp-labs/xet/tree/prototype/160)
**Como rodar:** na branch, `cd frontend && npx vite` (API falsa em memória com dados fictícios, sem backend) e abrir `http://localhost:5173/dashboard?variant=A`. Troque a versão pela barra amarela embaixo ou pelas setas ← →. `&as=supervisor` mostra a visão da supervisora (o padrão é o administrador).

Igual nas três versões: números, seções e tabela "Por atendente" continuam como estão. A linha abre o chamado (`/chamados/:id`). **Assumir** só aparece na fila (no protótipo ele só mostra um aviso; na implementação, abre a conversa em Conversas). Em atendimento mostra o responsável ("Você" quando é a própria pessoa). O administrador sem setor escolhido vê a coluna **Setor**. Fila mostra há quanto tempo está esperando; em atendimento, há quanto tempo foi assumido. Uma legenda avisa que período e módulo não filtram as listas.

- **A — abaixo de "Agora":** duas tabelas largas, uma embaixo da outra, logo depois dos números "Agora", com a última mensagem. Mais informação, página mais longa. — [admin](https://github.com/gcaspp-labs/xet/blob/prototype/160/frontend/src/prototype/prototype-captures/160-A-abaixo-de-agora.png) · [supervisora](https://github.com/gcaspp-labs/xet/blob/prototype/160/frontend/src/prototype/prototype-captures/160-A-supervisor.png)
- **B — números viram abas:** os cartões "Na fila" e "Em atendimento" escolhem qual lista aparece embaixo, numa tabela só. Mais curta, mas mostra uma lista por vez. — [captura](https://github.com/gcaspp-labs/xet/blob/prototype/160/frontend/src/prototype/prototype-captures/160-B-numeros-viram-abas.png)
- **C — quadro lado a lado:** duas colunas compactas, Fila | Em atendimento, sem a última mensagem. As duas listas aparecem juntas, sem rolar. — [captura](https://github.com/gcaspp-labs/xet/blob/prototype/160/frontend/src/prototype/prototype-captures/160-C-quadro-lado-a-lado.png)

**Recomendação da Designer:** C, porque mostra a fila e os em atendimento juntos, sem trocar de aba nem rolar muito (histórias 1 e 2 da #159).

**Pergunta:** qual versão, ou o que mudar?
