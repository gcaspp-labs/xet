# Robô do legado (4R)

App separado que lança um atendimento encerrado do XET no **Cadastro de Atendimentos**
do sistema legado da 4R pela tela, como uma pessoa faria. O `npm start` sobe o laço
que pergunta ao XET o que lançar ([#413](https://github.com/gcaspp-labs/xet/issues/413));
a linha de comando continua disponível para um lançamento ou uma procura isolada. No
servidor ele roda no contêiner `legacy-robot` do Compose, atrás do profile `robot`
(spec [#410](https://github.com/gcaspp-labs/xet/issues/410)); o "Como rodar" abaixo é
para a máquina de desenvolvimento.

O que a tela tem e como o adaptador a percorre está em
[`docs/research/legacy-4r-screen.md`](../docs/research/legacy-4r-screen.md). O roteiro
do teste real está em [`docs/pilot-validation.md`](../docs/pilot-validation.md).

## Requisitos

- Node.js 24
- Chromium do Playwright (`npx playwright install chromium`)

## Preparo

```bash
cd robot
npm ci
npx playwright install chromium
```

## Contêiner (Docker Compose)

No servidor o robô não é um processo solto: ele é o serviço `legacy-robot` de
`deploy/compose.yml`, construído por [`robot/Dockerfile`](Dockerfile). A imagem é
Node 24 com o Chromium do Playwright e as bibliotecas do sistema; o processo é
`node dist/src/main.js`, o mesmo laço do `npm start`. A imagem final **não** leva os
testes compilados (`dist/test`) e roda como usuário comum (uid 1001), nunca root.

O serviço fica no profile `robot`, então o `make up` e o `docker compose up` sem o
profile sobem o XET **sem** o robô e sem precisar das credenciais dele. Para ligar o
robô, preencha no `deploy/.env` (a partir de `deploy/.env.example`) as quatro chaves
dele — `LEGACY_ROBOT_TOKEN` (o mesmo valor do backend), `LEGACY_BASE_URL`,
`LEGACY_USER` e `LEGACY_PASSWORD` — e suba com o profile:

```bash
docker compose -f deploy/compose.yml --env-file deploy/.env --profile robot up -d --build
```

**A senha não vai no ambiente do contêiner.** O Compose cria o secret
`legacy_password` a partir de `LEGACY_PASSWORD` do `.env` e o monta em
`/run/secrets/legacy_password`, só no `legacy-robot`; o serviço recebe apenas
`LEGACY_PASSWORD_FILE=/run/secrets/legacy_password` e lê a senha do arquivo. Assim o
valor não aparece no `docker inspect` nem no ambiente do processo, e continua fora do
repositório e dos logs. A chave `LEGACY_PASSWORD` precisa existir no `.env` com o
profile ligado: vazia é aceita (o robô sai com `invalidConfig` até ser preenchida);
se a linha não existir, o Compose recusa a subida com `environment variable
"LEGACY_PASSWORD" required by secret "xet_legacy_password" is not set`.

Ao trocar a senha no `.env`, recrie o robô para o secret novo valer — o `up -d`
sozinho não atualiza o conteúdo do secret:

```bash
docker compose -f deploy/compose.yml --env-file deploy/.env --profile robot up -d --force-recreate legacy-robot
```

Se o Compose do servidor for antigo e não aceitar `environment:` como origem de
secret, use o fallback por arquivo fora do repositório: troque o bloco `secrets` de
`deploy/compose.yml` por `legacy_password: { file: /etc/xet/legacy_password }`, crie o
arquivo com `install -d -m 700 /etc/xet && install -m 600 /dev/null
/etc/xet/legacy_password` e preencha com `printf '%s' "$LEGACY_PASSWORD" >
/etc/xet/legacy_password` (sem quebra de linha; se houver uma no fim, o robô a
remove). O resto do serviço não muda.

O mesmo efeito pela variável de ambiente: `COMPOSE_PROFILES=robot make up`. Para
acompanhar só o robô:

```bash
docker compose -f deploy/compose.yml --env-file deploy/.env logs -f legacy-robot
```

Para parar tudo com o robô ligado, o profile também entra na descida — o `make down`
já inclui o `--profile robot`:

```bash
COMPOSE_PROFILES=robot make down
# ou, sem o make:
docker compose -f deploy/compose.yml --env-file deploy/.env --profile robot down
```

O `down` sem o profile pode deixar o `legacy-robot` no ar e falhar ao remover as
redes `robot-internal` e `robot-egress` ("network has active endpoints").

Sem o profile, o backend sobe com `LEGACY_ROBOT_TOKEN` vazio, não monta as rotas
`/internal` e avisa na subida ("internal legacy routes are disabled"); é o estado
esperado enquanto o robô não for liberado. Com o profile ligado e alguma das quatro
chaves faltando, só o robô sai com `invalidConfig` (código 2, sem citar valores) e
reinicia com espera crescente até as chaves entrarem; o resto do stack continua no ar.

O contêiner não publica porta: o backend o alcança pela rede interna `robot-internal`
e ele usa a rede `robot-egress` só para chegar à tela da 4R. A senha do legado existe
só no arquivo do secret montado nesse serviço (`/run/secrets/legacy_password`); não
vai para o backend, o banco, o repositório, o ambiente do contêiner nem o log.

## Como rodar

Tudo pela linha de comando, com as credenciais só no ambiente (máquina de
desenvolvimento):

```bash
export LEGACY_BASE_URL='https://...'
export LEGACY_USER='...'
export LEGACY_PASSWORD='...'

npm run build
npm run launch -- --data .pilot/launch.json   # imprime {"legacyNumber":"..."}
npm run find -- --protocol XET-2026-000123    # imprime {"legacyNumber":"..."} ou {"legacyNumber":null}
```

`LEGACY_BASE_URL`, `LEGACY_USER` e `LEGACY_PASSWORD` são as únicas fontes de
endereço e credencial fora do contêiner. Se `LEGACY_PASSWORD_FILE` estiver definida,
ela aponta para um arquivo com a senha e tem prioridade sobre `LEGACY_PASSWORD` — é
assim que o contêiner recebe o Docker secret (o arquivo é lido em uma linha; só o fim
de linha final é removido, espaços fazem parte da senha). A senha nunca vai para o
código, para o arquivo de dados, para o repositório nem para o log: o log troca o
valor por `***`. `LEGACY_HEADLESS=false` abre o navegador com janela, para depurar.

O legado não tem endereço direto para o cadastro. A cada lançamento o robô entra
por `LEGACY_BASE_URL`, faz login só se a tela pedir a senha, fecha o aviso de
aniversariante quando ele aparece, percorre **Movimentos → Atendimentos → Técnicos**
e clica em **Inserir** para abrir o Cadastro de Atendimentos. A sessão do navegador
é reaproveitada entre lançamentos. `find` usa o filtro **Solicitação** da mesma
lista: preenche o protocolo e pressiona Enter, e reconhece a linha tanto no
formato novo (`Protocolo: <protocolo>`) quanto no antigo (`Protocolo XET:
<protocolo>`), para um chamado lançado antes da mudança não ser lançado de novo.

No Cadastro, a ordem é a da tela: **Setor** → **Cliente pela lupa** → **Usuário** →
**Sistema** → Status → Contato → Solicitação → Solução → Confirmar. A escolha do
cliente pela lupa é o que recarrega a tela; só depois dela as listas de Usuário e
Sistema passam a ser as do setor escolhido.

Na tela real de hoje, **Concluído (data e hora)** vem desabilitado; nesse caso o
robô não preenche o campo e registra `finishedAt not editable on screen` no log — o
legado preenche a conclusão sozinho ao confirmar. O Confirmar não devolve o número
num aviso: o legado volta para a lista de Atendimentos Cadastrados (que abre
filtrada por Status = PENDENTE) e o robô lê o número na linha do protocolo.

## Laço de trabalho (XET)

`npm start` sobe o robô como processo de longa duração: ele pergunta ao XET o que
fazer, lança **um atendimento por vez** e devolve o resultado. O robô não guarda
fila nem dado; a fila é do XET.

| Variável | Para quê |
| --- | --- |
| `XET_INTERNAL_URL` | Raiz da API interna do XET (ex.: `http://backend:8080`) |
| `LEGACY_ROBOT_TOKEN` | Token de serviço, o mesmo dos dois lados |
| `LEGACY_BASE_URL`, `LEGACY_USER` | Endereço e usuário do legado |
| `LEGACY_PASSWORD` | Senha do legado fora do contêiner (uso local com `npm`) |
| `LEGACY_PASSWORD_FILE` | Arquivo com a senha (no contêiner: `/run/secrets/legacy_password`, o Docker secret). Com ele, tem prioridade sobre `LEGACY_PASSWORD` |
| `LEGACY_ROBOT_PORT` | Porta do `POST /wake`. Fora do contêiner o padrão é `8091`, própria para não conflitar com o backend do `make dev` em `:8090`; na imagem, o `robot/Dockerfile` define `8090`, a mesma que o backend usa em `http://legacy-robot:8090` |
| `LEGACY_HEADLESS` | `false` abre a janela do navegador, para depurar |

O ciclo:

1. `POST /internal/legacy/next` com `Authorization: Bearer <token>`. A resposta é
   `200` com a reserva achatada (`claimId` + os campos neutros) ou `204` (nada a
   fazer). Sem trabalho, pergunta de novo a cada 60 segundos; `POST /wake`, com o
   mesmo token, encurta a espera (`202` com o token certo, `401` sem ele).
2. Antes de lançar, **procura** o protocolo no legado. Se já existe — lançado à mão
   ou que caiu depois de confirmar —, não preenche o formulário e devolve o número
   encontrado.
3. Lança pelo adaptador e devolve o resultado em
   `POST /internal/legacy/results`:

   ```json
   {"claimId":"...","outcome":"launched","legacyNumber":"..."}
   {"claimId":"...","outcome":"failed","errorKind":"unavailable","errorReason":"Legado indisponível."}
   ```

   O `errorKind` usa o vocabulário de `legacy_launch_error`: `unavailable` e
   `unknown_result` são passageiros; `login_refused`, `screen_unrecognized` e
   `field_refused` esperam correção (no `field_refused` e no `login_refused`,
   `errorReason` é a mensagem que o legado mostrou, quando ele mostra uma). O login
   que não volta dentro do prazo é `unavailable`, não `login_refused`. Quem decide o
   que fazer com cada um é o XET.

Se a devolução do resultado falhar por rede, o robô insiste enquanto o processo
viver, sem reservar outro. Se o processo receber SIGINT/SIGTERM no meio de um
lançamento, ele tenta devolver o resultado **uma única vez**, sem o signal
abortado e com o timeout de 15 s do cliente, antes de sair. Se o processo cair,
o XET vence a reserva e a próxima tentativa procura antes de lançar. A senha do legado e o token nunca aparecem em
log, erro ou arquivo: o log troca os dois por `***`.

### Arquivo de dados

O lançamento neutro tem exatamente estes campos, todos obrigatórios:

```json
{
  "protocol": "XET-2026-000123",
  "finishedAt": "2026-12-02T14:30:00-03:00",
  "contactName": "Contato de Teste",
  "clientCode": "0000",
  "sector": "Setor de Teste",
  "user": "Atendente de Teste",
  "system": "Sistema de Teste",
  "request": "Assunto de teste\n\nProtocolo: XET-2026-000123",
  "solution": "Resolução de teste"
}
```

`finishedAt` é ISO 8601 **com fuso**; o adaptador formata para a tela.

### Saída e códigos de saída

O resultado vai no stdout, em JSON. Os logs vão no stderr, uma linha JSON por
evento; num erro, a última linha do stderr é o JSON do erro.

| Código | Significado |
| --- | --- |
| 0 | Deu certo |
| 1 | Erro neutro do legado: `unavailable`, `loginRefused`, `screenUnknown`, `fieldRefused` (com a mensagem que o legado mostrou) ou `resultUnknown` |
| 2 | Entrada ou configuração inválida (arquivo, argumento ou variável de ambiente) |
| 3 | Erro inesperado; veja o log |

## Testes

```bash
npm test
```

Da raiz do repositório, `make test-robot` roda o mesmo `npm ci` + `npm test`.

Compila em modo `strict` e roda os testes com o adaptador falso. A navegação do
adaptador real é provada contra uma tela falsa local, aberta no Chromium do
Playwright em modo headless: sem rede e sem o legado. Nenhum teste toca a base real
da 4R.

## Mapa da tela

A ferramenta de mapa abre a tela real, deixa a pessoa entrar e navegar e despeja a
estrutura da página (rótulos, tipos de campo, opções das listas) num arquivo local
em `robot/.map/`, que o git ignora. Nada é lançado.

```bash
LEGACY_BASE_URL='...' LEGACY_USER='...' LEGACY_PASSWORD='...' \
  npm run map -- --url '<endereço de entrada>' --lists
```

Sem `--headless`, o navegador abre com janela e espera o Enter para capturar a tela
em que a pessoa parou. Entre, feche o aviso de aniversariante se ele aparecer,
percorra Movimentos → Atendimentos → Técnicos, clique em Inserir e deixe o Cadastro de
Atendimentos pronto, sem preencher nem confirmar.

### Caminhada automática

Com as credenciais no ambiente, `npm run walk` faz o mesmo caminho sozinha, pelo
mesmo código do adaptador: login, aviso do dia (se aparecer), Movimentos →
Atendimentos → Técnicos e o Inserir. Grava a estrutura do início, da lista e do
Cadastro, mais um print de cada tela, em `robot/.map/walk-<data>/` (fora do git).

```bash
LEGACY_BASE_URL='...' LEGACY_USER='...' LEGACY_PASSWORD='...' npm run walk
```

Ela só olha: não preenche campo, não clica em confirmar e não grava nada. Use
`--headed` para ver a janela e `--out <pasta>` para escolher onde gravar. A senha
sai do log já trocada por `***`.

## Regras do repositório público

- Nunca coloque endereço com credencial, usuário do robô, nome de atendente, código
  de cliente, número do legado real nem print com dado real no repositório, na issue
  ou no PR.
- Arquivos de piloto ficam em `robot/.pilot/` e o mapa em `robot/.map/`, ambos fora
  do git.
