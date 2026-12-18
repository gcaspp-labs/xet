# Tela do legado 4R: Cadastro de Atendimentos

Mapa da tela real que o robô percorre para lançar um atendimento. Acompanha a
spec [#410](https://github.com/gcaspp-labs/xet/issues/410) e a tarefa
[#411](https://github.com/gcaspp-labs/xet/issues/411).

O repositório é público: aqui não entra endereço com credencial, usuário do robô,
nome de atendente, código de cliente, número do legado real nem print com dado real.

## Como o mapa é levantado

A ferramenta `npm run map` (em [`robot/src/map/explore.ts`](../../robot/src/map/explore.ts))
abre a tela, deixa a pessoa entrar e navegar até o Cadastro de Atendimentos e
despeja a estrutura da página — rótulos, tipos de campo, opções das listas — num
arquivo local em `robot/.map/`, fora do git. Ela não lança nada.

Com as credenciais no ambiente, `npm run walk` (em
[`robot/src/map/walk.ts`](../../robot/src/map/walk.ts)) faz o caminho sozinha, pelo
mesmo código do adaptador, e grava a estrutura e um print do início, da lista e do
Cadastro em `robot/.map/walk-<data>/`, também fora do git. Ela não preenche campo,
não confirma e não grava nada no legado.

**Estado do levantamento:** feito na tela real em 02/12/2026 com o usuário do robô;
a caminhada chegou ao Cadastro de Atendimentos e gravou a estrutura e os prints. A
conferência das listas foi refeita com a cascata ligada: escolhendo o Setor e o
Cliente pela lupa, **13 dos 14 atendentes ativos casam** por nome no setor; falta o
de-para de 1 atendente de Contabilidade e o de-para módulo → sistema (#414/#416).
Contagens em [`pilot-validation.md`](../pilot-validation.md). O clique que grava
também foi conferido: em 02/12/2026 o robô lançou dois atendimentos de teste na
base real (L1) e leu o número na lista. Falta só cancelar os dois no legado.

## Entrada e caminho até a tela

Caminho informado pelo Laboratório em 02/12/2026 e conferido na caminhada.

| Item | Valor |
| --- | --- |
| Endereço de entrada | `LEGACY_BASE_URL` (não vai para cá) |
| Tela de login | Campos Usuário e Senha; o botão de confirmar é uma imagem, `input#IMAGE2` |
| Aviso depois do login | Aniversariante do dia, quando aparece; o robô fecha antes de seguir |
| Página de menus | `homeprincipal.aspx`: barra Utilitários, Cadastro, **Movimentos**, Relatórios, Manutenção, Apontamentos |
| Caminho até a lista | Movimentos (hover) → Atendimentos (hover) → Técnicos (clique) |
| Lista | **Atendimentos Cadastrados** (`wwatendimento.aspx`) |
| Botão de incluir | `input#INSERT`, `title="Inserir"`, na lateral da lista |
| Cadastro | **Cadastro de Atendimentos** (`atendimento.aspx`) |

Observações do menu, que é uma tabela GeneXus (`td.ThemeClassicMainItem` com um
`span.ThemeClassicMainFolderText`): os submenus só existem no DOM depois do hover no
nível anterior. Hover em **Movimentos** abre a coluna com **Atendimentos**; hover em
**Atendimentos** abre a coluna com **Recepção → Técnicos**. Não há endereço direto
para o cadastro: o robô percorre o menu a cada lançamento.

## Campos do formulário

"Seletor" é o que o adaptador usa em `robot/src/legacy/fourr.ts`. Os ids são os da
tela (GeneXus) e não carregam dado de ninguém.

| Campo | Origem no lançamento neutro | Tipo de campo | Como o adaptador preenche | Confirmado na tela |
| --- | --- | --- | --- | --- |
| Data | — | texto somente leitura, preenchido pelo legado | não toca | Sim (leitura) |
| Status | fixo | `select#ATENDIMENTOSTATUS`; o item Concluído tem valor `A` | escolhe o item pelo texto "CONCLUÍDO" | Sim |
| Concluído (data e hora) | `finishedAt` | `input#ATENDIMENTOATENDIDODATAHORA` **desabilitado**, com um `span` somente leitura ao lado | não preenche enquanto estiver desabilitado (ver abaixo) | Sim (leitura) |
| Cancelado | — | mesmo formato do Concluído, desabilitado | não toca | Sim (leitura) |
| Contato | `contactName` | `input#ATENDIMENTOCONTATODESCRICAO` | texto | Sim |
| Empresa | — | `select#ATENDIMENTOEMPRESAID` (o valor efetivo vem do `hidden#vEMPRESAID`) | não toca; a tela já vem com a empresa do login | Sim (leitura) |
| Cliente | `clientCode` | `input#CLIENTEID`, com a lupa `input#PROMPT` ao lado | código do legado (a **CHAVE** do cliente), escolhido na lupa; a razão social vem do cadastro do legado | Sim |
| Setor | `sector` | `select#ATENDIMENTOSETORID` | escolhe pelo texto da opção | Sim (lista com 16 itens, contando o SELECIONE) |
| Usuário | `user` | `select#USUARIOID` | escolhe pelo texto da opção; o robô entra sempre com o login dele | Sim (lista com 21 itens, nenhum repetido) |
| Sistema | `system` | `select#SISTEMACODIGO` | escolhe pelo texto da opção | Sim (lista com 5 itens de sistema, além do SELECIONE) |
| Solicitação | `request` | `textarea#ATENDIMENTOCONTEUDOTEXTO` | texto com quebras de linha | Sim |
| Solução | `solution` | `textarea#ATENDIMENTOSOLUCAOTEXTO` | texto com quebras de linha | Sim |
| Classificação | `classification` | `select#CLASSIFICACAOID`, com o rótulo `CLASSIFICAÇÃO` num `span#TEXTBLOCKCLASSIFICACAOID` (sem `<label for>`) | escolhe pelo texto da opção, depois do Setor, do Cliente (lupa) e do Sistema; vazia, não toca no campo | Sim (conferido só lendo em 18/12/2026) |
| Menu, Complexidade, Prioridade, Instrução técnica | — | listas e texto | deixados em branco | Sim |

### Cliente e Empresa são campos diferentes

**Empresa** é o grupo (a empresa dona do atendimento) e já vem preenchida pela tela
com a empresa do usuário logado; o robô não toca nela. **Cliente** é o cliente do
atendimento (por exemplo, uma prefeitura ou câmara) e o campo recebe o **código**, não
o nome: é a coluna **CHAVE** da lista.

O código não aparece no formulário. Ele sai da lupa ao lado do campo
(`input#PROMPT`), que abre `promptcliente.aspx` num `iframe` com a grade **RAZÃO
SOCIAL / MUNICIPIO / CHAVE / EMPRESA** e um botão de selecionar por linha
(`vSELECT_0001`…`vSELECT_0010`, dez por página), filtrável por Empresa, Razão social e
Município. A grade esconde a coluna CHAVE: o valor fica num `td` escondido da própria
linha (o `GridContainerDataV` da grade não acompanha a troca de página).

Para montar um lançamento com o nome do cliente em mãos: abrir a lupa, achar a linha
pelo nome/município, ler a CHAVE e usar esse número no `clientCode`. A pesquisa mostra
dez linhas por página (botões Primeiro/Anterior/Próximo/Último) e a CHAVE pode estar
em qualquer uma: o robô percorre as páginas até achá-la e, se não estiver em nenhuma,
falha com `fieldRefused` ("Cliente não encontrado na lista do legado"), sem lançar.
Conferido na tela real em 02/12/2026 (só leitura: a lupa foi aberta e fechada sem
selecionar nada, e o campo Cliente continuou em `0`).

### Listas de escolha (Setor, Usuário, Sistema, Classificação)

**Usuário, Sistema e Classificação mudam com o Setor** — mas só depois de a tela
recarregar. Trocar o Setor sozinho não dispara a recarga (o `onchange` do campo só
marca a tela como alterada). A recarga vem na escolha do **Cliente pela lupa**: ao
voltar da "Pesquisa de Clientes", o Setor continua escolhido e as listas de
Usuário, Sistema e Classificação já são as daquele setor. Conferido na tela real
em 02/12/2026 para Usuário e Sistema e em 18/12/2026 para Classificação (só
leitura).

Por isso a ordem do robô é: Setor → Cliente (lupa) → Usuário → Sistema →
Classificação → Status → Contato → Solicitação → Solução → Confirmar.

| Lista | Itens |
| --- | --- |
| Setor | 15 (além do SELECIONE) |
| Usuário | de 8 a 34 por setor (além do SELECIONE) |
| Sistema | de 1 a 25 por setor (além do SELECIONE) |
| Classificação | de 14 a 15 nos setores que têm opções; nos demais, só o SELECIONE |

A conferência dessas listas contra os setores, atendentes e módulos ativos do XET
está em [`pilot-validation.md`](../pilot-validation.md) ("Conferência das listas").

### O menu demora a aparecer depois do login

A página inicial monta o menu por script: depois do login, o documento carrega
antes de "Movimentos" existir (medido: o Cadastro abriu 6,6 s depois de começar).
O adaptador espera o item do menu aparecer, até 30 s, antes de tentar o hover —
sem isso, a primeira navegação depois do login caía em `screenUnknown`.

### Concluído (data e hora) vem desabilitado

Na tela real, mesmo com Status = Concluído, o campo Concluído vem `disabled` e o
valor é mostrado por um `span.ReadonlyAttribute`; clicar, dar duplo clique ou
disparar o `change` do Status não o habilita. O adaptador não força o campo: ele
registra `finishedAt not editable on screen` no log e segue.

No piloto de 02/12/2026 ficou claro que **o legado preenche o Concluído sozinho**
ao confirmar: os dois atendimentos de teste saíram com a data e a hora da
gravação. A decisão do Laboratório é lançar assim mesmo; o Fim do chamado do XET
não chega nessa coluna.

## Confirmação e número

| Item | Valor |
| --- | --- |
| Botão que confirma | `input type=button` com o texto **Confirmar**, sem id, no rodapé do cadastro |
| Botão ao lado | **Fechar** (descarta, sem gravar) |
| Como o número aparece | **Não aparece em aviso.** O legado grava e volta para a lista de Atendimentos Cadastrados; o número é o da linha com a linha `Protocolo: <protocolo>` (nos lançamentos antigos, `Protocolo XET: <protocolo>`) |
| Filtro da lista | A lista abre com **Status = PENDENTE**; um lançamento concluído não aparece nela. O robô escolhe a primeira opção do filtro (SELECIONE) antes de procurar |
| Mensagem de recusa de campo | A confirmar; o adaptador leva o texto que apareceu no erro `fieldRefused` |

O adaptador espera até 60 s pela lista. Se ela não voltar, uma mensagem de recusa
vira `fieldRefused` e, sem sinal nenhum, `resultUnknown` — porque não dá para saber
se o legado gravou.

O número **nunca** é lido de um diálogo: o legado não mostra número em aviso, e um
aviso que repetisse a Solicitação devolveria o ano do protocolo (`2026`), não o
atendimento. Diálogo só serve para reconhecer a recusa de um campo.

## Como procurar pelo protocolo

`find(protocolo)` usa a própria lista (Atendimentos Cadastrados): limpa o filtro de
**Status** (a lista abre em PENDENTE), limpa o filtro de texto **SOLICITAÇÃO** se ele
veio preenchido da busca anterior (o 4R guarda o último filtro e a lista abre
filtrada mesmo sem o parâmetro no endereço) e só então preenche o filtro com o
protocolo e pressiona Enter; a lista passa a mostrar só as linhas
que contêm o texto (busca por trecho). Desde o [#709](https://github.com/gcaspp-labs/xet/issues/709)
o robô procura só o protocolo e reconhece a linha tanto no formato novo
(`Protocolo: <protocolo>`) quanto no antigo (`Protocolo XET: <protocolo>`). Se o
filtro foi aplicado e a grade fica sem a
linha e igual por **2,5 s**, com uma segunda leitura depois disso, o lançamento nunca
foi feito e o resultado é `null` — vale mesmo que a lista já estivesse vazia antes da
busca. A janela é longa porque a recarga da GeneXus mostra a grade vazia enquanto
busca: uma grade vazia por 800 ms não prova nada. Se a lista não termina de responder,
o resultado é erro (`screenUnknown`), nunca `null` — senão um "não achei" falso levaria
a lançar duas vezes. As linhas de dado são só as da grade
(`#GridContainerTbl tr[id^="GridContainerRow_"]`); tabela de layout, cabeçalho e
paginação ficam de fora.

A submissão do filtro (Status ou Solicitação) só conta como respondida quando o
documento troca **ou**, se a GeneXus responder no mesmo documento, quando o campo
fica com o valor pedido e a grade para de mudar por 2,5 s. Troca de documento é a
página nova, não a navegação no mesmo documento: o robô marca o documento antes
da ação e só conta quando a marca some, porque hash e `pushState` também disparam
o evento de navegação sem recarregar a grade. Não basta esperar o `load` depois da
ação: o documento atual já está carregado e o robô leria a grade velha. Sem
nenhuma das duas respostas, o resultado é `screenUnknown`.

| Item | Valor |
| --- | --- |
| Tela de consulta | Atendimentos Cadastrados, a mesma do "Inserir" |
| Campo de busca | `input#vATENDIMENTOCONTEUDOTEXTO` (o rótulo é SOLICITAÇÃO) |
| Como dispara a busca | Enter no campo (o legado refaz a consulta) |
| Coluna do número | **NUMERO** (`th` da grade); a grade esconde as colunas de código, então o adaptador pega a célula visível alinhada com o cabeçalho |

Conferido na tela real em 02/12/2026: `find` de um protocolo nunca lançado devolveu
`{"legacyNumber":null}` sem erro, sem gravar nada.

## Sessão

**Decisão da tarefa [#657](https://github.com/gcaspp-labs/xet/issues/657):** a
sessão é **de um chamado só**. Cada `find()` abre um navegador, um contexto e um
login próprios; o `launch()` do mesmo chamado usa a sessão que o `find()` abriu
(é nela que o `confirm` lê a lista) e a descarta no fim. Se um chamado começar por
`find()` com uma sessão sobrando do anterior, o robô fecha a que sobrou antes de
abrir a nova; um `launch()` sem `find()` antes abre e fecha a própria sessão. A
sessão guarda de qual protocolo é e recusa servir o `launch` de outro: nesse caso
a sessão anterior é fechada e uma nova é aberta. O `close()` encerra o que
estiver aberto no desligamento, e o laço do robô fecha a sessão ao fim de cada
chamado — inclusive quando o `find` acha o lançamento e não há `launch` para
descartá-la. Nenhum estado do legado — filtro, tela aberta, login — atravessa
chamados. Um chamado por vez, sem paralelismo.

O motivo é o filtro guardado pelo 4R: na sessão reaproveitada, a segunda procura
abria a lista já filtrada pela busca anterior, a grade não mudava e o robô
terminava em `screenUnknown`. O custo de um login por chamado é o preço de não
herdar esse estado.

## Decisão do adaptador

O legado fica atrás de um contrato neutro, em
[`robot/src/legacy/adapter.ts`](../../robot/src/legacy/adapter.ts):

- `launch(data) → { legacyNumber }` e `find(protocol) → { legacyNumber } | null`;
- `data` é o lançamento neutro: protocolo, fim do chamado, contato, código do
  cliente, setor, usuário, sistema, solicitação e resolução;
- erros neutros: `unavailable`, `loginRefused`, `screenUnknown`, `fieldRefused`
  (com a mensagem do legado) e `resultUnknown`.

A implementação real é [`fourr.ts`](../../robot/src/legacy/fourr.ts); a falsa,
[`fake.ts`](../../robot/src/legacy/fake.ts), registra o lançamento recebido e
simula cada erro, e é a que os testes usam. O caminho login → aviso → menu → "+"
também tem uma tela falsa local (`robot/test/helpers/fake-legacy-site.ts`) que roda
com o Chromium do Playwright sem rede e sem o 4R, com a mesma estrutura de menu,
grade e ids do formulário descrita aqui. Se a 4R oferecer uma API um dia, só a
implementação real muda; o XET e o resto do robô não.

## Credenciais

Só de `LEGACY_BASE_URL`, `LEGACY_USER` e `LEGACY_PASSWORD`, no ambiente. A senha não
entra no código, no repositório, no arquivo de dados, na issue nem no log — o log a
troca por `***`. O XET não conhece a senha do robô e não guarda senha de atendente.
