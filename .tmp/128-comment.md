## Protótipo — aguardando escolha

Branch: [`prototype/128`](https://github.com/gcaspp-labs/xet/tree/prototype/128) (não vai pra main; só dados fictícios numa API falsa no navegador: 237 chamados no contato, 412 no órgão).

**Janela de histórico em Contatos e Órgãos (igual nas 3 versões):** tabela no padrão aprovado na #126 — Protocolo (com assunto), Chegada, Contato (só no órgão), Setor, Responsável, Situação; todas ordenáveis pelo título; padrão do mais novo pro mais antigo; paginação no rodapé, sem o corte de 200.

![janela contato](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-janela-contato.png)
![janela órgão](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-janela-orgao.png)

**Aba Histórico do chamado — 3 versões (`?variant=A|B|C`):**

**A — lista + "Ordenar":** cartões de hoje, botões Chegada/Protocolo/Situação e setas ‹ › de página.
![A](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-A-aba.png)
![A página 2](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-A-aba-pagina2.png)

**B — tabela compacta:** seletor "Do contato / Do órgão", uma tabela por vez (Protocolo, Chegada, Situação); coluna da direita mais larga nessa aba.
![B](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-B-aba.png)
![B órgão](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-B-aba-orgao.png)

**C — 5 recentes + janela:** a aba mostra os 5 últimos de cada; "Ver os N chamados" abre a mesma janela grande dos cadastros.
![C](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-C-aba.png)
![C janela](https://raw.githubusercontent.com/gcaspp-labs/xet/prototype/128/frontend/src/components/prototype-captures/128-C-janela.png)

Fica pra implementação: guardar página/ordem na URL.

**Pergunta:** qual versão da aba seguir (A, B ou C), ou o que mudar?
