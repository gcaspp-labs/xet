# Design — Central de atendimento via WhatsApp

A interface segue o design system da GCASPP LAB: [gcaspp-labs/glab-design-system](https://github.com/gcaspp-labs/glab-design-system). O brand book do repositório (README) é a referência de marca, tom, cor, tipografia, espaço e layout; este documento diz como aplicá-lo com shadcn/ui neste sistema.

Regra geral: o shadcn/ui fornece o comportamento e a acessibilidade dos componentes; a aparência vem dos tokens e das diretrizes do design system. Quando os dois divergirem, vale o design system.

## Dependência

- O design system entra como dependência npm do frontend, fixada por commit: `npm install github:gcaspp-labs/glab-design-system#a583ac3` (versão 2.0.0). Quando o repositório tiver a tag, trocar o commit pela tag (`#v2.0.0`).
- Usamos somente `tokens/tokens.css`, os ícones e os logos. O `css/components.css` **não** é importado: os componentes vêm do shadcn, estilizados com os tokens.
- Atualizar o design system é uma mudança deliberada: trocar a versão no `package.json`, conferir o CHANGELOG e revisar as telas.

## Tokens e tema

- `tokens/tokens.css` é importado no `src/index.css` antes do Tailwind. Ele define as variáveis (`--ink`, `--paper`, `--accent`…) para o tema claro, o escuro pelo sistema operacional e os temas forçados por `data-theme`.
- As variáveis do shadcn são mapeadas uma única vez para os tokens, sem bloco `.dark` próprio: como os tokens já mudam com o tema, o shadcn acompanha automaticamente.
- O mapeamento é feito direto nas cores do Tailwind (`--color-*` em `@theme inline`), sem as variáveis intermediárias do shadcn: a variável `--accent` do shadcn colide com o token `--accent` do design system.
- A variante `dark:` do Tailwind segue a mesma regra do design system: `data-theme="dark"`, ou tema escuro do sistema operacional sem `data-theme="light"`.
- A pessoa escolhe Claro, Escuro ou Sistema no menu de configurações; sem escolha, vale Sistema, que segue o sistema operacional. A escolha fica no navegador e é aplicada em `data-theme` antes de pintar a tela. O `color-scheme` acompanha o tema, para barras de rolagem e seletores nativos, e os avisos (`sonner`) também.
- O alto contraste é uma camada do projeto sobre os tokens, que o design system não tem, ligada por `data-contrast="high"`, com valores para o tema claro e o escuro. Texto com contraste de ao menos 7:1 sobre o fundo; bordas e foco bem visíveis. O tamanho do texto usa os mesmos estilos de texto, multiplicados por um fator (100%, 115% ou 130%). Os dois são aplicados antes de pintar a tela, como o tema. Com o texto maior que o padrão (variante `scaled-text`), o painel empilha a coluna lateral e o título da Topbar mantém largura mínima, levando as ações para a linha de baixo.

- A escala de cinza do projeto é outra camada sobre os tokens, em `src/index.css`, para separar fundo da página, cartões, cabeçalho de tabela e bordas nos temas claro e escuro. Usa a escala `zinc` do Tailwind (aprovada em 19/11/2026): `paper` #e4e4e7 (claro) e #09090b (escuro), `surface` #ffffff e #18181b, `surface-2` #f4f4f5 e #27272a, `line` #d4d4d8 e #3f3f46, `line-soft` #e4e4e7 e #27272a, e `ink`, `ink-soft` e `ink-faint` com ao menos 4,5:1 sobre os três fundos. Tem os mesmos três blocos do alto contraste (claro, escuro pelo sistema e escuro forçado), todos com `:not([data-contrast='high'])`: o alto contraste não muda. O cabeçalho de tabela (`TableHeader`) usa `bg-muted`, sem fundo no alto contraste.

| Variável do shadcn | Token do design system |
| --- | --- |
| `--background` | `--paper` |
| `--foreground` | `--ink` |
| `--card`, `--popover` | `--surface` |
| `--card-foreground`, `--popover-foreground` | `--ink` |
| `--primary` | `--accent` |
| `--primary-foreground` | `--on-accent` |
| `--secondary`, `--muted`, `--accent` | `--surface-2` |
| `--secondary-foreground`, `--accent-foreground` | `--ink` |
| `--muted-foreground` | `--ink-soft` |
| `--destructive` | `--danger` |
| `--border`, `--input` | `--line` |
| `--ring` | `--focus` |
| `--radius` | `--radius-8` (botões); campos usam `--radius-7` e painéis `--radius-12` diretamente |
| `--sidebar` | `--surface` |
| `--sidebar-foreground` | `--ink-soft` |
| `--sidebar-primary`, `--sidebar-accent` | `--accent-soft` (item ativo) |
| `--sidebar-primary-foreground`, `--sidebar-accent-foreground` | `--accent-strong` |
| `--sidebar-border` | `--line` |

Cores de estado (`--success`, `--warning`, `--danger` e seus `-soft`, `--warning-ink`) são expostas ao Tailwind (`@theme inline`) com os mesmos nomes, para uso em Pill, Note e afins. Não usar cores fixas (`#fff`, `text-white`, paleta padrão do Tailwind) em telas: sempre tokens. Texto sobre `accent` usa `on-accent`.

## Tipografia

- Família IBM Plex, servida localmente pelo pacote Fontsource (`@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-serif`, `@fontsource/ibm-plex-mono`), sem depender do Google Fonts em tempo de execução. Substitui a fonte Geist instalada pelo shadcn.
- Os estilos de texto do design system (`title-page`, `title-panel`, `body`, `label`, `caption`, `overline`, `table-head`, `kpi-value`, `mono-num`…) viram utilitários do Tailwind com os mesmos nomes, gerados a partir das classes `.t-*` do `tokens.css`. Os valores são copiados para `src/index.css` (`@utility`); ao atualizar o design system, conferir se mudaram.
- `sans` para interface (corpo 14px), `serif` peso 600 para títulos, `mono` tabular para números, protocolos (`2026-000123`) e telefones.

## Componentes

| Design system | shadcn/ui | Adaptação |
| --- | --- | --- |
| Button | `Button` | Variantes: `default` = primário (uma vez por tela), `outline` = padrão, `ghost`, `sm`; `destructive` vira texto em `danger`, nunca botão vermelho cheio; botão de ícone 32×32 sempre com `aria-label` |
| Panel | `Card` | `surface`, borda `line`, raio `radius-12`, **sem sombra**; título `title-panel`; corpo sem padding quando contém tabela |
| Drawer | `Dialog` no centro da tela (exceção do projeto) | O design system define o Drawer lateral e não tem dialog; o xet usa janela central por decisão do projeto. Largura `drawer-width` (até 92vw), altura limitada à tela, com rolagem só no corpo; sombra `shadow`, véu `overlay`; título `title-drawer`; rodapé sempre visível, com Cancelar (ghost) e ação primária. Criar e editar registros sempre nessa janela. Com bloqueio ou fechamento normal, conforme spec.md › Janelas de formulário. A gaveta da barra lateral no celular continua em `Sheet` |
| Pill | `Badge` (variante `status`) | Ponto colorido + palavra; `success`, `warning`, `danger`, `neutral`. A palavra é obrigatória |
| Tag | `Badge` (variante `tag`) | `accent-strong` sobre `accent-soft`, raio `radius-6`; para categorias (ex.: módulos), nunca status |
| Chip | `ToggleGroup` | Seleção única; ativo em `accent` com `on-accent` |
| FormField | `Field`, `Label`, `Input`, `Textarea`, `Select`, `Checkbox` | Rótulo `label` em `ink-soft` sempre visível; dica abaixo; raio `radius-7`; foco troca a borda para `accent`. A lista do `Select` abre abaixo do campo, sem cobrir o item selecionado; sem espaço embaixo, abre acima dele |
| SearchBox | `Input` com ícone de busca | Largura máxima 260px; busca imediata, sem botão |
| Table | `Table` | Cabeçalho `table-head`; números em mono à direita; primeira coluna com título e subtítulo |
| Tabs | `Tabs` | Ativa com sublinhado `accent` de 2px |
| Toast | `sonner` | Rodapé central, ~2,5s, ícone de confirmação em `success`, frase no particípio ("Chamado encerrado"), 13px no tamanho Padrão, acompanhando o tamanho do texto. Não captura o cursor, para não bloquear o que está embaixo; só o link de ação recebe clique, e ele some enquanto houver uma janela aberta. Erros que exigem ação usam Note, não toast |
| Note | `Alert` (variante `warning`) | Ícone de aviso + uma frase em `warning-ink` sobre `warning-soft`, sem título |
| EmptyState | `Empty` | Ícone de 30px a 50% e uma frase em `ink-faint` |
| Sidebar | `Sidebar` | Acompanha o tema, sobre `surface`, em vez de ficar escura nos dois temas como no brand book (decisão do projeto); começa abaixo do Cabeçalho; recolhe para só os ícones, com o botão no topo da própria barra, alinhado à direita e, recolhida, no centro da coluna de ícones, e a escolha fica no navegador; abaixo de 760px vira gaveta, aberta pelo botão do Cabeçalho. Grupos com título fixo: Helpdesk (Atendimentos, Chamados, Dashboard, Contatos, Conexão) e Cadastro (Órgãos, Módulos, Assuntos, Setores). Chamados fica ativo em `/conversas` e `/conversas/:id`; a tela do chamado (`/chamados/:id`) mantém Atendimentos ativo |
| Menu de configurações | `DropdownMenu` | No rodapé da barra lateral, abaixo do nome do usuário: botão "Configurações" com a escolha de tema, as preferências de alertas e de acessibilidade, "Usuários" e, logo abaixo, "Sistema legado" (os dois só para o administrador) e "Sair". Ícones de 15px |
| Cabeçalho | Componente próprio | Fixo no topo, na largura toda, sobre `surface` com borda `line` e altura `--header-height` (56px): marca à esquerda e notificações à direita |
| Sino de notificações | `Popover` sobre `@base-ui/react` | Botão `outline` com contador em `accent`, ou em cor de alerta com número desconectado. Número desconectado no topo, depois os chamados na fila com `Button` `sm` "Abrir" (`ghost`) e "Assumir" (`outline`); vazio usa EmptyState. Erro ao assumir aparece como Note dentro da lista. Cabe na largura do celular |
| Topbar | Componente próprio | A mesma em todas as telas que a usam, fixa abaixo do Cabeçalho, sobre `paper`, integrada à coluna do conteúdo e sem faixa com divisória: voltar nas telas internas (ex.: "Voltar à lista", do chamado para a lista de Atendimentos), título `title-page` e no máximo uma ação primária ou filtro, centrada na linha do título sem aumentar a altura da faixa; o título começa a 30px do topo no computador (16px no celular), o primeiro bloco de conteúdo (e do subtítulo, quando existe) fica 16px abaixo do bloco do título e não há breadcrumb em nenhuma tela |
| KpiCard | Componente próprio sobre `Card` | Rótulo `overline`, valor `kpi-value`, subtexto `caption`. Não é usado no Dashboard: lá os números vão para a tabela por atendente e as linhas Total e "Do setor", na única seção "No período", que não recolhe; os números da Fila, de Em atendimento e de Pendentes vão para os títulos das abas do bloco "Ao vivo" no alto de Atendimentos, que recolhe por um botão de ícone `ghost` ao lado do título, com `aria-expanded` e `aria-label` |

Assunto do formulário: campo de texto com sugestões, com o mesmo visual do `Combobox` dos órgãos e dos municípios, que aceita um texto fora da lista. Pergunta ao salvar: etapa na mesma janela do formulário, sem abrir outra por cima, com a frase e o texto em questão no corpo e, no rodapé, Voltar (ghost), Não adicionar (`outline`) e Adicionar (primário).

Componentes sem equivalente no design system (ex.: balões de conversa, player de áudio, indicador de conexão) são compostos com os mesmos tokens e regras: `surface` e `line` para contêineres, raios pequenos, sem sombra fora de camadas flutuantes, estados com palavra além da cor.

Tela Chamados (`/conversas`, `/conversas/:id`): três colunas a partir da largura `xl` (260px, flexível, 320px), empilhadas abaixo dela, com a altura da tela. Esquerda: Panel "Meus chamados", lista com contato, última mensagem, horário `mono-num` e protocolo; o item aberto tem borda `accent` e fundo `accent-soft`. Centro: a conversa, ou EmptyState ("Selecione um atendimento" ou "Sem atendimentos disponíveis"). Direita: Panel com nome acessível "Fila, pendentes, em atendimento e histórico" e `Tabs` Fila, Pendentes, Em atendimento e Histórico (Histórico só com um chamado aberto); com outra aba ativa, Fila e Pendentes levam um contador redondo em `accent`, com o mesmo estilo do sino, e rótulos acessíveis "Fila, N a assumir" e "Pendentes, N para retomar". A aba Em atendimento mostra a mesma lista do bloco "Ao vivo" de Atendimentos, em versão para o painel de 320px, 5 por página com altura fixa e paginação no rodapé, atualizada ao vivo, vazia com "Nenhum chamado em atendimento.", e clicar num chamado abre a janela Visualizar, só de leitura, sem trocar de página. As quatro abas cabem no painel de 320px e no celular, na mesma fileira. Na Topbar, o título pode quebrar em várias linhas e as ações quebram de linha em vez de cortar.

Ações no topo da conversa: Ver chamado (`ghost`), Cancelar chamado (`destructive`, separado por um traço), Devolver à fila, Transferir e Outro setor (`outline`), e Encerrar (`default`) como ação principal. Para um chamado da fila, Assumir (`default`) ocupa o lugar de Encerrar. Na aba Fila, cada item tem Assumir (`default`), com nome acessível "Assumir chamado de <contato>".

Balões na tela Chamados: a área de mensagens usa `background` (`muted` no alto contraste), com borda `line-soft` acima e abaixo, para se distinguir do cartão. Enviado: `primary` com `primary-foreground`, canto inferior direito menor. Recebido: `card` com borda `line`, canto inferior esquerdo menor. Avisos do sistema: borda tracejada `line`, sem preenchimento, texto `ink-soft`. Só tokens, sem cores fixas; no alto contraste o texto tem ao menos 7:1. A tela do chamado segue com os balões anteriores (`accent-soft` e `card`).

Player de áudio: componente próprio, usado na gravação e nas mensagens. Botão de tocar e pausar, barra de progresso e tempo em `mono-num`, sobre `surface` e `line`, com os raios pequenos do design system. A barra funciona por teclado e a duração aparece uma única vez.

## Ícones

- `lucide-react` com `strokeWidth={1.7}`, para ficar no traço do design system (grade 24, traço 1,7, pontas arredondadas, `currentColor`). O conjunto próprio do design system é pequeno para as necessidades de um chat (microfone, enviar, play…), por isso o lucide é a fonte única de ícones, configurado nesse traço. A regra de lint `xet/icon-stroke` (`frontend/tools/oxlint/icon-stroke-plugin.js`, rodada por `make lint`) falha quando um ícone do `lucide-react` fica sem `strokeWidth={1.7}` ou usa outro valor.
- Tamanhos: 17px no menu, 15px em botões, 30px em estados vazios. Sem emoji e sem ícones preenchidos.

## Marca e layout

- Cabeçalho: símbolo a 32px, `gcaspp-simbolo.svg` no tema claro e `gcaspp-simbolo-escuro.svg` no escuro, + "GCASPP" e, abaixo, o nome do produto **"Central de Atendimento"**.
- Favicon: o favicon do design system (`assets/logos/favicon/favicon.svg`), copiado para `frontend/public/favicon.svg`, com o endereço versionado no `index.html` (`/favicon.svg?v=2`) para o navegador buscar o ícone novo no lugar do que estava em cache.
- Tela de login: fundo `paper`, Panel central com a assinatura `gcaspp-horizontal.svg` no tema claro e `gcaspp-horizontal-escuro.svg` no escuro, sem barra lateral.
- Aplicação: Cabeçalho fixo, barra lateral fixa abaixo dele (`sidebar-width`), Topbar fixa, conteúdo com padding `space-30` no desktop e `space-16` no celular, largura máxima `content-max` (exceto a tela Chamados, que usa a largura toda).
- Foco de teclado: outline sólido de 2px em `focus`, afastado 2px. Transições de 150–200ms, desligadas com `prefers-reduced-motion`.

## Conteúdo e tom

- Português do Brasil, linguagem administrativa clara e impessoal ("Assuma o chamado para responder"), sem emoji.
- Caixa de frase em botões, títulos e menus: "Novo contato", "Fila do setor".
- Status em uma palavra ou expressão curta: "Na fila", "Em atendimento", "Encerrado", "Conectado", "Desconectado".
- Toasts no particípio: "Chamado assumido", "Mensagem enviada", "Contato salvo".
- Avisos dizem o problema e a próxima ação numa frase: "Número desconectado. Reconecte pelo QR code."
- Formatos pt-BR: data `02/03/2026`, hora `14:05`, telefone `(11) 99999-0000`, CNPJ `00.000.000/0000-00`.
