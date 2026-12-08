## Protótipo — botão e janela "Registrar atendimento por telefone"

Branch: [`prototype/322`](https://github.com/gcaspp-labs/xet/tree/prototype/322) (descartável, só dados fictícios, só desktop).

Para ver, no worktree da branch:

```bash
cd frontend && BACKEND_URL=http://127.0.0.1:9 npm run dev -- --port 5322
```

Depois abra `http://localhost:5322/atendimentos?prototype=322&variant=A`. A barra inferior troca a versão (também com ← →), abre e fecha a janela, salva vazio para mostrar os erros e troca o tema. `&estado=salvo` mostra o aviso com o protocolo e a linha nova na lista; `&captura=1` esconde a barra.

São três versões da janela, porque a pergunta é como organizar oito campos dentro dela:

| Versão | Ideia | Captura |
| --- | --- | --- |
| **A** — uma janela, contato no topo | Uma coluna só, na mesma largura das janelas de hoje (`--drawer-width`). Setor primeiro (é ele que define os módulos), contato escolhido/resumido no topo e, abaixo de uma divisão "Atendimento", órgão, módulos, assunto, resolução e início/fim. É a mais previsível e a que menos muda o padrão do `FormDialog`. | [322-A.png](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-A.png) · [fim do formulário](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-A-fim.png) |
| **B** — duas etapas na janela | Etapa 1 "Quem ligou": setor e contato (busca, Novo contato). Etapa 2 "O atendimento": contato fixo no topo com "Trocar", e o resto do formulário. Cada etapa cabe sem rolagem e o atendente confirma o contato antes de digitar o atendimento. Custa um clique a mais e um "Voltar". | [322-B1.png](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-B1.png) · [322-B2.png](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-B2.png) |
| **C** — janela larga, duas colunas | 780 px: coluna esquerda fixa com setor e lista de contatos sempre à vista; direita com o atendimento em duas colunas (módulos lado a lado, início e fim na mesma linha). Tudo aparece de uma vez, sem rolagem; a janela destoa das outras do app. | [322-C.png](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-C.png) |

Estados que valem para as três: [erro de campo sem perder o preenchido](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-A-erros.png) e [salvo, com o protocolo no aviso e a linha nova na lista](https://github.com/gcaspp-labs/xet/blob/prototype/322/prototype-captures/322-A-salvo.png).

Decisões que tomei em todas:

- O botão fica no topo, à direita da busca, junto do período e dos filtros — o mesmo lugar em que o "Novo chamado" fica em Chamados. Só aparece em Atendimentos.
- O **setor** mostra uma linha de ajuda: atendente e supervisor registram no próprio setor; só o administrador troca. Assim a janela não promete uma troca que a pessoa não tem.
- A **marca Telefone** na lista é um ícone de telefone com o texto, logo abaixo do protocolo, e não uma coluna nova: a linha continua com as mesmas colunas de hoje e só o registro por telefone ganha a marca; os antigos seguem como WhatsApp, sem marca.
- O aviso de sucesso diz "Atendimento registrado · protocolo 2026-000132" — o protocolo é o que o atendente precisa ler para o cliente ainda na ligação.
- "Novo contato" está no lugar certo em B e C, mas não está ligado ao `ContactSheet`: no protótipo ele só existe para mostrar o posicionamento.

Falta decidir qual versão vira o resultado esperado (ou a mistura: A com a lista de contatos de C, B com o cabeçalho de A).
