GOLANGCI_LINT_IMAGE := golangci/golangci-lint:v2.14.0
SQLC_IMAGE := sqlc/sqlc:1.29.0
POSTGRES_IMAGE := postgres:17-alpine
# Binário estático do ffmpeg (com libopus) usado no CI; o digest fixa o conteúdo da imagem.
FFMPEG_IMAGE := mwader/static-ffmpeg:9.0.2@sha256:7d9bdaaf887f7e6ce6151f67325c344074b5ff1fb75316011c3376503e449a7b
# Caches do Go e do golangci-lint reaproveitados entre execuções do lint.
LINT_CACHE_DIR ?= $(HOME)/.cache/xet-lint

# Portas por pasta: cada worktree (a pessoa, cada agente) pode ter um .env.ports, fora do git,
# com XET_SLOT (um nome curto) e XET_PORT_OFFSET (somado a todas as portas abaixo). Sem o arquivo,
# valem as portas de sempre, que são as do CI. A tabela de cada pasta fica em
# docs/agents/commands.md, seção Concorrência; o modelo do arquivo, em .env.ports.example.
-include .env.ports
XET_SLOT ?=
XET_PORT_OFFSET ?= 0
port = $(shell echo $$(($(1) + $(XET_PORT_OFFSET))))
# Sufixo dos nomes que não podem se repetir entre pastas (contêineres, volume, trava, log).
SLOT_SUFFIX := $(if $(XET_SLOT),-$(XET_SLOT))

DEV_DB_PORT := $(call port,5440)
DEV_BACKEND_PORT := $(call port,8090)
DEV_FRONTEND_PORT := $(call port,5173)
DEV_DB_CONTAINER := xet-dev-db$(SLOT_SUFFIX)
DEV_LOG := /tmp/xet-dev$(SLOT_SUFFIX).log
E2E_BACKEND_PORT := $(call port,18080)
E2E_CNPJ_PORT := $(call port,18081)
E2E_FRONTEND_PORT := $(call port,15173)
E2E_DB_PORT := $(call port,15432)
# Os testes ponta a ponta leem estes valores do ambiente (frontend/playwright.config.ts e e2e/).
export XET_SLOT XET_PORT_OFFSET E2E_BACKEND_PORT E2E_CNPJ_PORT E2E_FRONTEND_PORT E2E_WORKERS
export XET_E2E_DB_CONTAINER := xet-e2e-db$(SLOT_SUFFIX)

DEV_DATABASE_URL ?= postgres://xet:xet@localhost:$(DEV_DB_PORT)/xet?sslmode=disable
E2E_DB_CONTAINER := $(XET_E2E_DB_CONTAINER)
E2E_DATABASE_URL := postgres://xet:xet@localhost:$(E2E_DB_PORT)/xet?sslmode=disable
# Trava dos alvos E2E (ver run-e2e): um diretório por pasta, porque os dois alvos disputam o
# mesmo contêiner de banco e as mesmas portas do Playwright. Pastas com XET_SLOT diferente têm
# contêiner e portas próprios, e por isso travas próprias. É um diretório criado com mkdir
# (atômico no POSIX e presente no macOS), e não um flock, que não existe no macOS.
E2E_LOCK_DIR ?= /tmp/xet-e2e$(SLOT_SUFFIX).lock

# Carga do alvo test-e2e-stress (#534). Padrão escolhido: 10 repetições de cada caso com 6
# navegadores em paralelo, mais que os 4 do uso local, sobre o mesmo banco compartilhado.
# Repetição e concorrência juntas é o que expõe as corridas de queuedTicketId e de
# conversas-nova.spec.ts; ajuste E2E_STRESS_REPEAT/E2E_STRESS_WORKERS se a máquina não aguentar.
E2E_STRESS_REPEAT ?= 10
E2E_STRESS_WORKERS ?= 6
# Casos que usam queuedTicketId/openQueued (fixtures.ts), mais o conversas-nova.spec.ts.
# quotes-screen.spec.ts fica de fora: usa o mesmo helper por outro caminho e entra se a
# causa aparecer lá (decisão do planejamento da #528).
E2E_STRESS_SPECS ?= e2e/formatacao-na-conversa.spec.ts e2e/pendente.spec.ts e2e/quotes.spec.ts e2e/reactions.spec.ts e2e/subjects.spec.ts e2e/transfer-sector.spec.ts e2e/conversas-nova.spec.ts

# Com NoNewPrivs (shell do Claude Code), o /snap/bin/docker falha no snap-confine.
# Nesse caso, chama o binário do snap direto, pelo socket do Docker.
SNAP_DOCKER_BIN := /snap/docker/current/bin
ifneq ($(wildcard $(SNAP_DOCKER_BIN)/docker),)
ifneq ($(shell grep -q '^NoNewPrivs:[[:space:]]*1' /proc/self/status && echo yes),)
export PATH := $(SNAP_DOCKER_BIN):$(PATH)
export DOCKER_HOST ?= unix:///var/run/docker.sock
endif
endif

# Corpo comum dos alvos E2E: pega a trava, compila o backend, sobe o banco próprio do E2E,
# roda $(1) com esse banco e derruba o banco no fim, com a rodada passando ou falhando. Fica
# num shell só para a trava segurar a rodada inteira e a limpeza rodar até se o Playwright quebrar.
# A trava evita rodar test-e2e e test-e2e-stress juntos: os dois usam o mesmo contêiner e as
# mesmas portas, e um derrubaria o banco do outro no meio da rodada. É um mkdir atômico, que
# existe no macOS (o flock não), com o PID de quem pegou a trava dentro: se a rodada morrer sem
# limpeza (kill -9), o próximo alvo vê que o PID não existe mais e assume a trava em vez de ficar
# preso. Trava sem o arquivo de PID (rodada morta entre o mkdir e a gravação) não é assumida: o
# alvo pede para apagar o diretório, para não derrubar uma rodada que acabou de começar. Um
# arquivo solto no mesmo caminho (sobra da versão anterior, que usava flock) é apagado e a trava
# é assumida.
# A limpeza (banco e trava) roda no fim normal, na falha e também no Ctrl-C (INT/TERM); o shell
# só executa o trap quando o comando da frente termina, e no terminal o Ctrl-C interrompe o
# Playwright junto, então a limpeza é imediata.
define run-e2e
	@if ! mkdir "$(E2E_LOCK_DIR)" 2>/dev/null; then \
		if [ ! -d "$(E2E_LOCK_DIR)" ]; then \
			rm -f "$(E2E_LOCK_DIR)"; \
			mkdir "$(E2E_LOCK_DIR)" 2>/dev/null || { echo "Não consegui pegar a trava E2E ($(E2E_LOCK_DIR))."; exit 1; }; \
		elif [ ! -r "$(E2E_LOCK_DIR)/pid" ]; then \
			echo "A trava E2E ($(E2E_LOCK_DIR)) existe sem dono. Se não houver rodada E2E em andamento, apague esse diretório e rode de novo."; \
			exit 1; \
		elif kill -0 "$$(cat "$(E2E_LOCK_DIR)/pid")" 2>/dev/null; then \
			echo "Já existe uma rodada E2E em andamento nesta pasta (make test-e2e ou make test-e2e-stress): espere ela terminar."; \
			exit 1; \
		else \
			rm -rf "$(E2E_LOCK_DIR)"; \
			mkdir "$(E2E_LOCK_DIR)" 2>/dev/null || { echo "Não consegui pegar a trava E2E ($(E2E_LOCK_DIR))."; exit 1; }; \
		fi; \
	fi; \
	echo $$$$ > "$(E2E_LOCK_DIR)/pid"; \
	trap 'docker stop $(E2E_DB_CONTAINER) >/dev/null 2>&1; rm -rf "$(E2E_LOCK_DIR)"' EXIT; \
	trap 'exit 130' INT TERM; \
	cd backend && go build -o /dev/null ./cmd/server || exit $$?; \
	docker rm -f $(E2E_DB_CONTAINER) >/dev/null 2>&1 || true; \
	docker run -d --rm --name $(E2E_DB_CONTAINER) \
		-e POSTGRES_USER=xet -e POSTGRES_PASSWORD=xet -e POSTGRES_DB=xet \
		-p $(E2E_DB_PORT):5432 $(POSTGRES_IMAGE) >/dev/null || exit $$?; \
	until docker exec $(E2E_DB_CONTAINER) pg_isready -h 127.0.0.1 -U xet -d xet >/dev/null 2>&1; do sleep 1; done; \
	cd ../frontend && DATABASE_URL="$(E2E_DATABASE_URL)" $(1)
endef

.PHONY: frontend-deps robot-deps dev dev-db dev-db-stop dev-restart dev-backend dev-frontend sqlc check-generated check-emoji-catalog check-frontend-limits test test-backend test-transcriber test-robot test-e2e test-e2e-stress lint lint-backend lint-frontend lint-verify check-sensitive-paths ci-ffmpeg up down logs create-admin dev-create-admin

## Desenvolvimento: banco em :5440, backend em :8090 e frontend em :5173 (com proxy para o backend),
## somadas ao XET_PORT_OFFSET do .env.ports da pasta, se houver.
## Portas fora das padrão (5432/5433/8080/8081) para conviver com outros projetos rodando na mesma máquina.
dev: dev-db
	$(MAKE) -j2 dev-backend dev-frontend

dev-db:
	@docker start $(DEV_DB_CONTAINER) >/dev/null 2>&1 || docker run -d --name $(DEV_DB_CONTAINER) \
		-e POSTGRES_USER=xet -e POSTGRES_PASSWORD=xet -e POSTGRES_DB=xet \
		-p $(DEV_DB_PORT):5432 -v $(DEV_DB_CONTAINER):/var/lib/postgresql/data $(POSTGRES_IMAGE) >/dev/null
	@until docker exec $(DEV_DB_CONTAINER) pg_isready -h 127.0.0.1 -U xet -d xet >/dev/null 2>&1; do sleep 1; done

dev-db-stop:
	docker stop $(DEV_DB_CONTAINER)

## Reinicia o backend e o frontend de desenvolvimento em segundo plano, liberando
## o terminal (log em /tmp/xet-dev.log, ou /tmp/xet-dev-<XET_SLOT>.log). Necessário a cada
## mudança no backend, que roda com go run e não recarrega sozinho. Só derruba as portas desta pasta.
dev-restart: dev-db
	-@fuser -k -TERM $(DEV_BACKEND_PORT)/tcp $(DEV_FRONTEND_PORT)/tcp >/dev/null 2>&1
	@for i in $$(seq 30); do fuser $(DEV_BACKEND_PORT)/tcp $(DEV_FRONTEND_PORT)/tcp >/dev/null 2>&1 || break; sleep 1; done
	@setsid nohup $(MAKE) -j2 dev-backend dev-frontend > $(DEV_LOG) 2>&1 < /dev/null &
	@for i in $$(seq 120); do \
		curl -sf -o /dev/null http://localhost:$(DEV_BACKEND_PORT)/health && curl -sf -o /dev/null http://localhost:$(DEV_FRONTEND_PORT) && \
		echo "Ambiente de desenvolvimento no ar: http://localhost:$(DEV_FRONTEND_PORT) (log em $(DEV_LOG))." && exit 0; \
		sleep 1; \
	done; echo "O ambiente não subiu em 2 minutos; veja $(DEV_LOG)." && exit 1

dev-backend:
	cd backend && DATABASE_URL="$(DEV_DATABASE_URL)" HTTP_ADDR=:$(DEV_BACKEND_PORT) COOKIE_SECURE=false go run ./cmd/server

## Cria um administrador no banco de desenvolvimento; a senha é pedida no terminal.
## Uso: make dev-create-admin NAME="Maria Silva" EMAIL=maria@exemplo.com
dev-create-admin: dev-db
	cd backend && DATABASE_URL="$(DEV_DATABASE_URL)" go run ./cmd/server create-admin -name "$(NAME)" -email "$(EMAIL)"

## Gera o código Go das queries (backend/db/queries) com sqlc.
sqlc:
	docker run --rm -u "$$(id -u):$$(id -g)" -v "$(CURDIR)/backend":/src -w /src $(SQLC_IMAGE) generate

## Sincroniza as dependências do frontend com o package-lock.json (npm ci) sempre que o
## package.json ou o lockfile forem mais novos que o node_modules (por exemplo, depois de
## um git pull que trouxe uma dependência nova). Sem mudança, não faz nada.
frontend-deps: frontend/node_modules/.package-lock.json

frontend/node_modules/.package-lock.json: frontend/package.json frontend/package-lock.json
	cd frontend && npm ci
	@touch $@

# Sincroniza as dependências do robô com o robot/package-lock.json (npm ci) sempre que o
# package.json ou o lockfile forem mais novos que o node_modules.
robot-deps: robot/node_modules/.package-lock.json

robot/node_modules/.package-lock.json: robot/package.json robot/package-lock.json
	cd robot && npm ci
	@touch $@

# Escuta em todas as interfaces para permitir testar pelo celular via Tailscale.
dev-frontend: frontend-deps
	cd frontend && BACKEND_URL=http://localhost:$(DEV_BACKEND_PORT) npm run dev -- --host --port $(DEV_FRONTEND_PORT) --strictPort

## Confere se o código gerado (sqlc, tabela de emojis das reações, limite do frontend) e o go.mod estão em dia com o que foi commitado.
check-generated: sqlc check-emoji-catalog check-frontend-limits
	cd backend && go mod tidy
	@git diff --exit-code -- backend/internal/db backend/go.mod backend/go.sum || \
		(echo "Código gerado desatualizado: rode make sqlc e go mod tidy e commite o resultado." && exit 1)
	@test -z "$$(git status --porcelain -- backend/internal/db)" || \
		(echo "Arquivos gerados pelo sqlc não commitados em backend/internal/db." && exit 1)

## Regera a tabela de emojis das reações (backend/internal/features/helpdesk/emoji_catalog.txt) a partir
## do seletor do frontend (emojibase-data instalado + grupos do EmojiPicker.tsx) e falha se ela
## mudar. Roda só o teste do catálogo, sem -race nem banco.
check-emoji-catalog: frontend-deps
	cd backend && go test ./internal/features/helpdesk -count=1 -run '^TestEmojiCatalogFollowsThePicker$$' -update-emoji-catalog
	@git diff --exit-code -- backend/internal/features/helpdesk/emoji_catalog.txt || \
		(echo "Tabela de emojis desatualizada: com npm ci no frontend, rode em backend/ go test ./internal/features/helpdesk -run TestEmojiCatalogFollowsThePicker -update-emoji-catalog e commite o resultado." && exit 1)

## Regera o limite do frontend (frontend/src/lib/limits.ts) a partir de helpdesk.MaxTextLength e falha
## se ele mudar. Roda só o teste do limite, sem -race nem banco.
check-frontend-limits:
	cd backend && go test ./internal/features/helpdesk -count=1 -run '^TestFrontendLimitsFollowTheBackend$$' -update-frontend-limits
	@git diff --exit-code -- frontend/src/lib/limits.ts || \
		(echo "Limite do frontend desatualizado: rode em backend/ go test ./internal/features/helpdesk -run TestFrontendLimitsFollowTheBackend -update-frontend-limits e commite o resultado." && exit 1)

## Testes: integração do backend e ponta a ponta com Playwright.
test: test-backend test-e2e

test-backend:
	cd backend && go test -race ./...

## Testes do serviço de transcrição (transcriber/): builda o estágio `test` da imagem, que não
## leva o modelo do Whisper, e roda a suíte comum (motor falso) dentro do contêiner. É o mesmo
## alvo no local e no CI. O teste com o modelo real fica de fora (TRANSCRIBER_MODEL_TEST=1).
test-transcriber:
	docker build --target test -t xet-transcriber-test transcriber/
	docker run --rm xet-transcriber-test python -m unittest discover -s tests -t .

## Testes do robô do legado (robot/): compila em modo strict e roda a suíte com o adaptador
## falso e a tela falsa local no Chromium do Playwright, sem tocar no legado. O Chromium é
## requisito da máquina (veja robot/README.md); o job do CI o instala.
test-robot: robot-deps
	cd robot && npm test

# Os testes ponta a ponta usam um banco próprio, criado do zero e removido ao final.
# O backend é compilado antes para que o Playwright não espere a compilação ao subir o servidor.
# O frontend-deps instala o Playwright numa pasta nova ou depois de mudar o lockfile; no CI,
# que roda npm ci antes, não faz nada.
# E2E_ARGS vai direto ao Playwright, para rodar só uma parte da suíte (arquivos ou -g "<título>");
# sem ele, roda tudo, como no CI. Ex.: make test-e2e E2E_ARGS="e2e/correction.spec.ts".
E2E_ARGS ?=
test-e2e: frontend-deps
	$(call run-e2e,npm run test:e2e -- $(E2E_ARGS))

## Estresse do E2E (#534): roda várias vezes só os arquivos afetados pelas corridas da #528 (os
## que usam queuedTicketId/openQueued e o conversas-nova.spec.ts, que não usa o helper), sem
## repetição automática e com vários navegadores ao mesmo tempo, sobre o banco próprio
## do test-e2e (criado do zero e removido ao final). Serve para reproduzir as corridas sob
## carga, não para o CI. Não altera nenhum teste; a carga vem de E2E_STRESS_REPEAT e
## E2E_STRESS_WORKERS (padrão no topo do Makefile). Como o test-e2e, usa a trava E2E: os
## dois não rodam juntos na mesma máquina.
test-e2e-stress: frontend-deps
	@echo "Estresse E2E: $(E2E_STRESS_REPEAT) repetições, $(E2E_STRESS_WORKERS) workers, retries=0"
	$(call run-e2e,npx playwright test $(E2E_STRESS_SPECS) --retries=0 --repeat-each=$(E2E_STRESS_REPEAT) --workers=$(E2E_STRESS_WORKERS))

## Lint: golangci-lint (via Docker) no backend; oxlint, Prettier e os tipos do E2E no
## frontend, Prettier no kit de verificação e os caminhos sensíveis do merge-gate.
lint: check-sensitive-paths lint-backend lint-frontend lint-verify

## Confere que cada expressão do bloco sensitive-paths de docs/agents/merge-gate.md
## casa com algum arquivo versionado (^\.claude/ é exceção: fica fora do git).
check-sensitive-paths:
	@bash scripts/check-sensitive-paths.sh

lint-backend:
	@mkdir -p "$(LINT_CACHE_DIR)"
	docker run --rm -u "$$(id -u):$$(id -g)" -v "$(CURDIR)/backend":/app -v "$(LINT_CACHE_DIR)":/cache -w /app \
		-e HOME=/tmp -e GOCACHE=/cache/go-build -e GOMODCACHE=/cache/mod -e GOLANGCI_LINT_CACHE=/cache/golangci-lint \
		$(GOLANGCI_LINT_IMAGE) golangci-lint run ./...

lint-frontend: frontend-deps
	cd frontend && npm run typecheck:e2e && npm run lint

## O kit de verificação fica fora do frontend: confere com o Prettier do frontend e a
## .prettierrc.json da raiz, que vale para os arquivos de scripts/verify/.
lint-verify: frontend-deps
	cd frontend && npx prettier --check ../scripts/verify

## Instala o ffmpeg do CI em /usr/local/bin, copiado da imagem estática (mais rápido e estável que o apt).
ci-ffmpeg:
	@id=$$(docker create $(FFMPEG_IMAGE)) && sudo docker cp $$id:/ffmpeg /usr/local/bin/ffmpeg; \
		status=$$?; docker rm $$id >/dev/null; exit $$status
	ffmpeg -hide_banner -encoders | grep -q libopus

## Implantação local com Docker Compose (requer deploy/.env).
up:
	docker compose -f deploy/compose.yml --env-file deploy/.env up -d --build

## O `--profile robot` entra sempre: sem ele, o `down` deixaria o contêiner do
## robô rodando (ele foi criado com o profile ligado) e falharia ao remover as
## redes `robot-internal` e `robot-egress` ("network has active endpoints").
## Com o robô desligado o profile não muda nada.
down:
	docker compose -f deploy/compose.yml --env-file deploy/.env --profile robot down

logs:
	docker compose -f deploy/compose.yml --env-file deploy/.env logs -f

## Cria um administrador no sistema em execução (make up); a senha é pedida no terminal.
## Uso: make create-admin NAME="Maria Silva" EMAIL=maria@exemplo.com
create-admin:
	docker compose -f deploy/compose.yml --env-file deploy/.env exec backend server create-admin -name "$(NAME)" -email "$(EMAIL)"
