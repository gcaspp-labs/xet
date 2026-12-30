# Comandos

Os comandos do xet que as skills rodam, a partir da raiz do repositório. Este arquivo é a fonte para os agentes; o `Makefile` é a fonte para as pessoas. Mantenha os dois de acordo.

| Para | Comando |
|---|---|
| Subir o ambiente de desenvolvimento | `make dev` (banco em `:5440`, backend em `:8090`, frontend em `:5173`, somadas ao `XET_PORT_OFFSET` da pasta: ver Concorrência); roda `npm ci` no frontend sozinho quando o `package.json` ou o lockfile são mais novos que o `node_modules` |
| Reiniciar o ambiente na branch atual | `make dev-restart` (em segundo plano, log em `/tmp/xet-dev.log`, ou `/tmp/xet-dev-<XET_SLOT>.log` numa pasta com `.env.ports`; necessário a cada mudança no backend; só derruba as portas da pasta) |
| Testes | `make test` (integração do backend com `go test -race` e ponta a ponta com Playwright); separados: `make test-backend`, `make test-transcriber` (suíte do serviço `transcriber/`, no contêiner, sem o modelo do Whisper), `make test-robot` (suíte do robô do legado em `robot/`, com o adaptador falso e a tela falsa local, sem tocar no legado) e `make test-e2e`; o `make test-e2e` e o `make test-e2e-stress` rodam `npm ci` no frontend sozinhos quando falta o `node_modules` ou ele está velho |
| Só uma parte dos testes ponta a ponta | `make test-e2e E2E_ARGS="e2e/<arquivo>.spec.ts ..."` ou `make test-e2e E2E_ARGS='-g "<título do teste>"'` (mesmo banco e mesma trava do `make test-e2e`; sem `E2E_ARGS`, roda a suíte inteira) |
| Estresse dos testes ponta a ponta | `make test-e2e-stress` (roda só os arquivos afetados pela #528 — os que usam o `queuedTicketId`/`openQueued` e o `conversas-nova.spec.ts`, que não usa o helper —, 10 vezes por padrão com 6 navegadores ao mesmo tempo e sem retries; `E2E_STRESS_REPEAT`, `E2E_STRESS_WORKERS` e `E2E_STRESS_SPECS` mudam a carga; não é para o CI, e ele e o `make test-e2e` não rodam juntos na mesma máquina) |
| Lint e formatação | `make lint` |
| Caminhos sensíveis do merge-gate | `make check-sensitive-paths` (roda no `make lint`; falha se uma expressão do bloco `sensitive-paths` não casar com arquivo versionado ou tiver sintaxe inválida) |
| Conferência do código gerado | `make check-generated` (sqlc, `go.mod`, a tabela de emojis das reações, que pede `npm ci` no frontend e o roda sozinho, e o limite do frontend, gerado de `helpdesk.MaxTextLength` por `go generate ./internal/features/helpdesk`; depois de mudar `backend/db/queries`, rode `make sqlc` antes) |
| Protótipo de interface | `make dev-restart` na branch `prototype/*`, com a tela aberta na porta de frontend da pasta (`http://localhost:5173` mais o `XET_PORT_OFFSET`; o comando imprime o endereço), depois do preparo isolado descrito abaixo. Endereço para a pessoa abrir de outro aparelho: o nome do Tailscale da máquina na mesma porta (passo 6 abaixo) |

## Antes do PR

O que o implementer roda antes de abrir ou atualizar um PR. A suíte ponta a ponta completa fica para o CI, que roda em todo PR e sem o qual a `merge-gate` não deixa entrar; se ele ficar vermelho, o PR volta ao implementer.

1. `make lint`.
2. `make check-generated`, se o ticket mexeu em `backend/db/queries`, no `go.mod`, nas reações ou no limite do texto (`helpdesk.MaxTextLength`).
3. `make test-backend`, sempre que o ticket mexeu no `backend/`.
4. `make test-transcriber` ou `make test-robot`, se o ticket mexeu em `transcriber/` ou em `robot/`.
5. `make test-e2e E2E_ARGS="..."` com os arquivos de `frontend/e2e/` da área que o ticket mexeu, mais os que ele criou ou alterou. Na dúvida sobre qual é a área, procure nos specs pelo nome da tela ou da rota (`grep -l`).
6. A suíte completa (`make test-e2e`, sem `E2E_ARGS`) só quando o ticket muda algo de todas as telas (layout geral, navegação, autenticação, permissões, WebSocket do painel) ou quando o ticket pedir.

## Protótipo de interface

Numa branch `prototype/*`, o protótipo só mostra o design system que o `frontend/package-lock.json` **daquele worktree** resolve. O `make dev-restart` continua sendo o comando que sobe a tela, mas ele reaproveita o `frontend/node_modules` que já estiver lá: o alvo `frontend-deps` só compara datas (`node_modules/.package-lock.json` mais novo que o `package.json` e o lockfile), e uma instalação copiada, linkada ou apontada de outro worktree passa nessa checagem sem ser o pacote certo. A versão declarada no `package.json` também não prova qual pacote está instalado. Por isso, prepare o ambiente antes de abrir a tela, na raiz do worktree atual:

1. Confirme que a instalação pertence a este worktree, e não a um link ou caminho de outro. O `readlink -f` devolve o próprio caminho mesmo quando o `node_modules` não existe, então a falta da pasta vem antes do `case`; um link quebrado não conta como falta (o `-e` falha nos dois casos), por isso o teste também exige que não seja link:

   ```bash
   root=$(git rev-parse --show-toplevel)
   if [ ! -e "$root/frontend/node_modules" ] && [ ! -L "$root/frontend/node_modules" ]; then
     echo "sem instalação: siga para o npm ci"
   else
     real=$(readlink -f "$root/frontend/node_modules")
     if [ -z "$real" ]; then
       real=$(readlink "$root/frontend/node_modules") # link quebrado: o -f não resolve, o destino cru ainda aparece na mensagem
     fi
     case "$real" in
       "$root/frontend/node_modules") echo "instalação local: siga para o npm ci" ;;
       *)
         if [ -e "$real" ]; then
           echo "instalação fora do worktree ($real): pare e avise a pessoa; não apague nem mexa nela"
         else
           echo "link quebrado ($real): pare e avise a pessoa; não apague nem mexa nela"
         fi
         false # sai com código diferente de 0, para não encadear com o npm ci
         ;;
     esac
   fi
   ```

   Quando o link está quebrado (o destino não existe), a mensagem é `link quebrado (<destino>)`, com o mesmo alerta de parar e o mesmo código 1: o `-e` falha no destino, mas o `-L` já garantiu que o caminho é um link, e o caso continua sendo de instalação fora do worktree.

   Um `npm link` feito só no pacote do design system (`node_modules/@gcaspp-labs/glab-design-system` apontando para outro lugar), com o resto do `node_modules` local, passa como "instalação local": o `npm ci` do passo 3 remove só o link, e é o passo 4 que mostra a diferença.

2. Leia no lockfile a URL resolvida e o commit efetivo do design system (o commit é o que vem depois do `#`):

   ```bash
   grep -A4 '"node_modules/@gcaspp-labs/glab-design-system"' frontend/package-lock.json
   ```

3. Com o passo 1 sem alerta, recrie a árvore instalada a partir do lockfile. O `npm ci` descarta o `node_modules` **deste** worktree:

   ```bash
   cd frontend && npm ci
   ```

4. Confira o que ficou instalado, ainda em `frontend/`:

   ```bash
   npm ls @gcaspp-labs/glab-design-system --depth=0
   node -p "require('./node_modules/@gcaspp-labs/glab-design-system/package.json').version"
   ```

   O `npm ls` imprime a versão e a URL resolvida com o commit (ex.: `@gcaspp-labs/glab-design-system@2.0.0 (git+ssh://git@github.com/gcaspp-labs/glab-design-system.git#a583ac3e…)`), e é ele que prova o commit instalado; o `package.json` de dentro do pacote traz só nome e versão. Se a URL, o commit ou a versão não forem os do passo 2, pare sem subir o protótipo e avise a pessoa.

5. Só então suba a tela, a partir da raiz do worktree: `make dev-restart`, no endereço que ele imprime.
6. **Link ao vivo para a pessoa.** O frontend aceita o nome do Tailscale da máquina, então a pessoa abre o protótipo do computador ou do celular. Monte o endereço com o nome da máquina e a porta de frontend da pasta (5173 mais o `XET_PORT_OFFSET`; na pasta da Ana, 5473):

   ```bash
   host=$(tailscale status --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))')
   port=$((5173 + $(sed -n 's/^XET_PORT_OFFSET=//p' .env.ports 2>/dev/null || echo 0)))
   echo "http://$host:$port/<rota>?variant=A"
   ```

   Um link por versão, trocando o `?variant=`. Abra cada um com `curl -sf -o /dev/null` antes de publicar. O protótipo fica no ar até a pessoa responder; não rode `make dev-db-stop` nem derrube as portas da pasta no fim.

Nunca aponte, copie ou linke o `node_modules` de outro worktree para o atual: cada branch `prototype/*` usa a sua própria instalação, e a preparação nunca altera, apaga nem aponta para a instalação de outra branch.

## Branch principal

A branch em que os PRs entram e de onde as outras partem: a `develop`. A `main` é a produção e só recebe a `develop` por um PR aberto pela pessoa. As skills e o script da `merge-gate` leem este bloco; mantenha o nome do bloco.

```main-branch
develop
```

## QA independente no T3

- Acione QA para mudanças visuais, novas funcionalidades, autenticação, permissões, atendimento, mensageria e regras críticas. Documentação pura dispensa QA; nesse caso, o Chief publica no PR uma dispensa como `approve` sob o marcador de QA, com o motivo, naquele commit. Em refatorações internas, decida conforme o risco de mudar comportamento. O Tucano mantém o fluxo atual.
- A verificação do QA complementa a do implementer. Antes de abrir o PR, o implementer mantém os testes e a publicação de evidências exigidos por `implement`. O QA escolhe também casos de borda e regressões relevantes.
- O Chief envia o mesmo ticket, base e SHA completo do PR a três instâncias independentes: um Reviewer de Padrões, um Reviewer de Spec e o QA. Os Reviewers examinam código e testes em leitura, cada um no seu eixo, enquanto o QA verifica comportamento em worktree própria. Se faltar capacidade, enfileire a etapa pesada sem dispensar QA.
- Confira o SHA antes de executar. Para testes do frontend, confirme Node e npm ativos e rode `make frontend-deps` na worktree do QA. Use a seção Evidência para fluxos visíveis. Para regras sem tela, use os testes de integração ou do robô correspondentes, em ambiente isolado. O próprio QA publica o parecer no PR, sob o marcador `<!-- QA-VERDICT -->`, no formato de `merge-gate.md` (SHA, cenários, esperado, observado e evidência acessível). Para jornadas, publique pela fase 6 de `verify-app`. Ambiente indisponível ou evidência ausente: ninguém publica parecer, e a trava recusa pela falta; avise a pessoa. Não edite código, asserções ou jornadas versionadas. Encaminhe lacunas ao implementer.
- Só prossiga à trava após os pareceres `approve` de Padrões, Spec e QA no mesmo commit; a dispensa do Chief vale como `approve` do QA. Se só a develop entrar no PR sem mudar o diff, o `approve` do QA continua valendo, pela mesma regra dos revisores em `merge-gate.md`; qualquer mudança no diff descarta os pareceres e pede nova revisão e QA. Na terceira reprovação do QA no mesmo PR (`Round: 3/2`), o Chief para e chama a pessoa. Falha funcional volta ao implementer. Ambiente indisponível, evidência ausente ou cenário obrigatório sem cobertura bloqueiam a rodada e são informados à pessoa. O Chief confere o parecer e a evidência de QA; o CI não muda.

## Evidência

Como a `verify-app` prova que uma mudança funciona no app em execução.

- **Nível:** `journeys`
- **Start:** `scripts/verify/scripts/launch.sh` (instância isolada: banco em `127.0.0.1:25440`, API de CNPJ falsa em `:28091`, backend em `127.0.0.1:28090` com `MESSAGING_PROVIDER=fake`, frontend em `127.0.0.1:25173`, somadas ao `XET_PORT_OFFSET` da pasta). Saída 3: o Docker não responde; avise a pessoa e pare.
- **Check:** `scripts/verify/scripts/doctor.sh` (só lê; saída 1 quer dizer que não vale conduzir).
- **Run:** `scripts/verify/scripts/drive.sh <jornada...>` ou `drive.sh all`. As jornadas ficam em `scripts/verify/journeys/`; o objeto `t` delas está descrito em `scripts/verify/README.md`. Depois, `scripts/verify/scripts/evidence.sh` gera o resumo.
- **Clean up:** `scripts/verify/scripts/cleanup.sh` (encerra só o que a execução iniciou; nunca por nome de processo).
- **Pasta de evidência:** `.verify-app/runs/<execução>/evidence/`, ignorada pelo git.
- **Mapa de fluxos:** `scripts/verify/features/README.md`.
- **Dados de teste:** o `launch.sh` cria o próprio administrador, e as jornadas criam setores, pessoas e contatos pela API (`t.seedSector`, `t.customer`), com senhas que morrem com o banco da execução. Nunca use o WhatsApp real: o número é simulado pelo adaptador falso, e o que depende do real fica como verificação manual. Nunca leia `.dev-credentials`.

## Ao rodar

- Ao filtrar a saída (`| tail`, `| grep`), comece com `set -o pipefail`, para o filtro não esconder uma falha.
- Confira o resultado do lint e dos testes antes de commitar, enviar ou abrir o PR. Não encadeie tudo num comando só.
- **Docker via snap:** com `NoNewPrivs=1` no shell, o `Makefile` e os scripts da `verify-app` chamam o binário do snap pelo socket. Se o Docker ainda assim falhar, avise a pessoa e pare.
- **Memória:** a máquina tem 15 GB e o swap costuma estar cheio. Paradas de 5 a 6 s no `make test-e2e` ou nas jornadas costumam vir da memória, não do código: confira `free -m` antes de culpar a mudança.

## Concorrência

Cada pasta que sobe o app ou roda testes tem as **suas** portas, os **seus** contêineres e o **seu** banco de teste. Isso vem do arquivo `.env.ports` na raiz da pasta, fora do git (modelo em `.env.ports.example`):

- `XET_SLOT`: nome curto da pasta. Entra no nome dos contêineres (`xet-dev-db-<slot>`, `xet-e2e-db-<slot>`), do volume do banco de desenvolvimento, da trava E2E e do log do `make dev-restart`.
- `XET_PORT_OFFSET`: somado a todas as portas do `make dev`, do `make test-e2e` e da `verify-app`.
- `E2E_WORKERS`: navegadores do `make test-e2e` nesta pasta (padrão 4).

Sem o arquivo, valem as portas de sempre, que são as do CI e as da pasta da pessoa.

| Pasta | `XET_SLOT` | `XET_PORT_OFFSET` | `make dev` (banco, backend, frontend) | `make test-e2e` (backend, CNPJ, frontend, banco) | `verify-app` (banco, backend, CNPJ, frontend) |
|---|---|---|---|---|---|
| `xet` (pessoa) | — | 0 | 5440, 8090, 5173 | 18080, 18081, 15173, 15432 | 25440, 28090, 28091, 25173 |
| `xet-implementer` (Jorge) | `jorge` | 100 | 5540, 8190, 5273 | 18180, 18181, 15273, 15532 | 25540, 28190, 28191, 25273 |
| `xet-franco` (Franco) | `franco` | 200 | 5640, 8290, 5373 | 18280, 18281, 15373, 15632 | 25640, 28290, 28291, 25373 |
| `xet-designer` (Ana) | `ana` | 300 | 5740, 8390, 5473 | 18380, 18381, 15473, 15732 | 25740, 28390, 28391, 25473 |
| `xet-reviewer` (Gean) | `gean` | 400 | 5840, 8490, 5573 | 18480, 18481, 15573, 15832 | 25840, 28490, 28491, 25573 |
| `xet-senior-reviewer` (Ciely) | `ciely` | 500 | 5940, 8590, 5673 | 18580, 18581, 15673, 15932 | 25940, 28590, 28591, 25673 |
| `xet-spec-reviewer` (Spec do Jorge) | `specjorge` | 600 | 6040, 8690, 5773 | 18680, 18681, 15773, 16032 | 26040, 28690, 28691, 25773 |
| `xet-senior-spec-reviewer` (Spec do Franco) | `specfranco` | 700 | 6140, 8790, 5873 | 18780, 18781, 15873, 16132 | 26140, 28790, 28791, 25873 |

Regras:

- **Tucano, uma pasta fixa por agente.** Cada agente trabalha sempre no mesmo worktree, o da tabela, e troca de branch a cada ticket (`git switch -c ticket/<NN>-<nome> origin/develop`). Nunca crie outro worktree nem outra pasta por ticket: a pasta nova não teria o `.env.ports` e cairia nas portas da pessoa.
- **Nunca** inicie, pare, reinicie nem reaproveite contêineres, portas, banco de teste ou trava E2E de outra pasta. O `make dev-restart` e os testes só tocam os da pasta atual.
- Outros projetos da máquina usam 5432, 5433, 8080 e 8081: não pare, remova nem altere os contêineres deles.
- O banco de desenvolvimento de cada slot começa vazio: crie o administrador com `make dev-create-admin` na própria pasta.
- **Memória:** a máquina tem 15 GB. Com duas pastas rodando E2E ou `verify-app` ao mesmo tempo, use `E2E_WORKERS=2` em cada uma e confira `free -m` antes de culpar a mudança por uma parada.
- Para nova pasta fixa, acrescente uma linha nesta tabela com um offset livre abaixo de 800 ou ajuste a faixa dinâmica do T3 no mesmo PR.

**Tarefas em paralelo:** até 3, uma por implementer. Use duas vagas normalmente. A terceira é opcional e exige tarefa independente e folga na máquina.

- No T3, cada tarefa que altera arquivos ou sobe o app recebe uma worktree dinâmica exclusiva, inclusive o Designer. Não há pasta fixa para o terceiro implementer: ele existe só no T3. No Tucano, mantenha os implementadores cadastrados.
- O script de criação de worktrees do projeto T3 executa `orchestrators/t3/prepare.py` do repositório agents-and-skills. Ele reserva um offset de 800 a 1900 em passos de 100 por pasta, gera um identificador exclusivo e limita o Playwright a dois workers. Antes de iniciar, confira o `.env.ports`. Se faltar, execute o mesmo script na raiz da worktree. Se falhar, pare antes de usar portas padrão.
- Confira a base remota antes de editar. A worktree delegada pode herdar o commit local do coordenador. Mantenha a pasta durante as correções. Antes do encerramento, pare os serviços próprios, confira alterações pendentes e preserve evidências. A reserva termina quando a pasta é removida. Arquivar a conversa pode manter a pasta.
- Antes de distribuir, confira `free -m`, `nproc`, `uptime` e `vmstat 1 4` (ignore a primeira amostra). Abra a terceira vaga com pelo menos 6 GiB disponíveis, carga de 1 minuto abaixo de 60% das CPUs disponíveis, CPU ociosa de pelo menos 40% e sem tráfego de swap nas três amostras. Reavalie a cada distribuição. Com menos de 4 GiB disponíveis, swap em movimento ou CPU ociosa abaixo de 20%, adie novos trabalhos até recuperar folga. Preserve o trabalho em curso.
- Com três implementadores, serialize as etapas pesadas entre todas as pastas (build de imagens, lint completo, testes com PostgreSQL, E2E e verify-app). O coordenador libera uma etapa por vez e mantém as demais em espera. Use no máximo dois workers E2E. Execute todos os testes exigidos antes do PR.
- Economize franquia distribuindo apenas tarefas independentes com resultado útil. Reaproveite evidências do mesmo commit e evite consultas periódicas de agentes sem trabalho.

## Teste manual

Para a pessoa testar um PR: `make dev-restart` na branch e a tela em `http://localhost:5173`, ou pelo celular via Tailscale em `http://<máquina>.<tailnet>.ts.net:5173`. As credenciais de desenvolvimento ficam em `.dev-credentials`, que só a pessoa lê. Testes com o WhatsApp real usam número de teste e ficam registrados em `docs/pilot-validation.md`.
