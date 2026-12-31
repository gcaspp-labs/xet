# Trava do merge

O que a `merge-gate` confere antes de um merge sem a pessoa, e como classificar o risco de cada ticket. Na dúvida, a trava chama a pessoa.

O script da `merge-gate` lê os **blocos de código com nome** deste arquivo (`checks`, `sensitive-paths`, `auto-merge-risk`, `command-mode-risk`, `command-mode-locked-paths`, `docs-spec-labels`, `docs-paths`, `marker`, `merge-method`). Edite o conteúdo dos blocos, mas mantenha os nomes.

## Checks obrigatórios

Os nomes exatos dos jobs do CI (`.github/workflows/ci.yml`) que precisam estar verdes no último commit do PR, um por linha:

```checks
Lint
Código gerado
Testes do backend
Testes do transcriber
Testes do robô
Testes ponta a ponta
```

## Áreas sensíveis

Um PR que toca qualquer um destes caminhos nunca entra sem a pessoa, a não ser com o modo comando ligado (veja abaixo). Uma expressão regular por linha, comparada com o caminho de cada arquivo do diff a partir da raiz:

```sensitive-paths
^backend/db/migrations/
^backend/internal/core/auth/
^backend/internal/core/users/
^backend/internal/features/helpdesk/access\.go$
^backend/internal/features/helpdesk/messaging/
^deploy/
^\.github/
^\.claude/
^scripts/verify/
^scripts/check-sensitive-paths\.sh$
^AGENTS\.md$
^CLAUDE\.md$
^docs/agents/
^Makefile$
^frontend/playwright\.config\.ts$
```

São as migrações, o login e as permissões, a integração com o WhatsApp (Whatsmeow), a implantação, o CI, as regras dos agentes, a configuração dos testes, o kit de verificação (`scripts/verify/`) e o próprio script da checagem dos caminhos sensíveis, para uma jornada não ser enfraquecida no mesmo PR que ela prova nem a checagem ser afrouxada sem a pessoa ver.

O bloco é conferido pelo `make check-sensitive-paths`, que roda no `make lint` (job **Lint** do CI): se uma expressão não casar com nenhum arquivo versionado ou tiver sintaxe inválida, o lint falha e lista cada uma. A única exceção é `^\.claude/`, que fica de propósito fora do git.

## Regra de risco

O papel de risco é aplicado ao ticket quando ele é criado, antes da implementação. A trava confere os caminhos de novo no diff real.

| Risco | Quando |
|---|---|
| `risk:high` | toca uma área sensível; muda o esquema do banco, a autenticação, as permissões por setor, a implantação, o CI ou as regras dos agentes; depende do WhatsApp real ou de outro serviço externo real; mexe numa regra crítica (assumir chamado com concorrência, só o responsável responde, um chamado aberto por contato e setor, idempotência de mensagens) |
| `risk:medium` | muda o comportamento de uma funcionalidade (uma regra de `docs/features/` ou de `spec.md` muda ou é acrescentada) |
| `risk:low` | documentação, textos, estilos, ou uma mudança só aditiva que não toca nenhuma regra existente |

Na dúvida entre dois níveis, use o maior.

## Merge sem a pessoa

Os riscos que podem entrar sem a pessoa quando a trava passa, um rótulo por linha. Qualquer outro precisa da aprovação da pessoa.

```auto-merge-risk
risk:low
risk:medium
```

Os riscos que entram sem a pessoa **só enquanto o modo comando estiver ligado**, um rótulo por linha. O modo comando é uma janela com fim que a pessoa entrega ao Chief (ex.: até 06:00); passou do horário, desliga sozinho, e a trava não aceita janela com mais de 24h nem fim escrito de forma relativa. Com a janela aberta, as áreas sensíveis também deixam de barrar, em qualquer risco, menos as travadas (bloco abaixo). A janela é conferida de novo no momento da decisão: se ela expirar ou for desligada enquanto a trava consulta o CI, o merge chama a pessoa. As outras checagens continuam valendo: CI verde, os pareceres `approve` de cada marcador no último commit ou carregados de um anterior como em `## Pareceres dos revisores e do QA`, nenhum teste removido, um único ticket. Fora da janela, nada muda. Liga e desliga na raiz do repo com o `command-mode.sh` da skill `merge-gate` (`on 06:00`, `status`, `off`), só quando a pessoa pedir. Quando o modo comando é o que libera o merge, a trava imprime uma linha `COMMAND MODE:` para o risco e outra com as áreas sensíveis liberadas; todas vão no comentário do PR.

```command-mode-risk
risk:high
```

As áreas que o modo comando **nunca** libera, uma expressão regular por linha. As duas primeiras são fixas: as regras dos agentes e da trava (`docs/agents/`) e o CI (`.github/`). As duas seguintes são os arquivos de regra da raiz, `AGENTS.md` e `CLAUDE.md`, que valem para os agentes tanto quanto `docs/agents/`. Um PR que toca qualquer uma delas sempre espera a pessoa, com a janela aberta ou não. Este bloco só acrescenta caminhos às duas fixas; ele não consegue tirá-las.

```command-mode-locked-paths
^docs/agents/
^\.github/
^AGENTS\.md$
^CLAUDE\.md$
```

Método de merge (`merge`, `squash` ou `rebase`):

```merge-method
merge
```

## PR de docs de uma spec

O PR de docs da `to-docs` fecha a spec (`Closes #<spec>`) e entra sem rótulo de risco quando a issue fechada tem os dois rótulos abaixo e o PR só mexe nos caminhos de `docs-paths`. CI verde, pareceres válidos de cada marcador e caminhos sensíveis continuam valendo; `docs/agents/` está fora de propósito, porque é regra dos agentes e espera a pessoa. Um PR de docs em rascunho (com divergências) nunca entra sozinho.

```docs-spec-labels
spec
to-docs
```

```docs-paths
^docs/features/
^docs/adr/
^GLOSSARY\.md$
```

## Pareceres dos revisores e do QA

O código é revisado por dois revisores em paralelo, um por eixo da `code-review`: **Padrões** (segue os padrões documentados do repo?) e **Spec** (faz o que o ticket e a spec pediram?). Cada um publica no PR o próprio comentário, que começa com o marcador do seu eixo, seguido das linhas `Verdict: approve | request-changes`, `Commit: <sha>` e `Round: <n>/2`. Cada marcador, inclusive o de QA, conta as próprias rodadas; a escalada por esgotamento de rodadas vale só para uma reprovação: um `request-changes` na terceira reprovação (`Round: 3/2`) chama a pessoa, e um `approve` com `Round: 3/2` não chama. O bloco `marker` tem um marcador por linha, o de Padrões primeiro, o de Spec depois e o de QA por último: a trava exige parecer `approve` válido de **cada** marcador, e a falta de um deles recusa. O `Commit` é o sha completo do commit avaliado, com 40 caracteres hexadecimais; qualquer outro valor — um sha curto, um nome de branch ou uma opção do git — é recusado. Os checks continuam obrigatórios no último commit do PR.

O parecer de QA usa o mesmo formato dos revisores, sob o marcador `<!-- QA-VERDICT -->`: marcador na primeira linha, `Verdict: approve | request-changes`, `Commit: <sha>` e `Round: <n>/2`. O QA conta as próprias rodadas pelo histórico do marcador de QA no PR, inclusive em outros SHAs: `Round` é o número de reprovações anteriores do QA no mesmo PR mais um; uma dispensa registrada como `approve` não conta como reprovação. O QA é independente dos revisores e roda no T3 conforme `docs/agents/commands.md`. O próprio QA publica o parecer no PR, com a evidência; quando o QA não se aplica, quem coordena o fluxo publica a dispensa como `approve`, com o motivo, naquele commit. Ambiente indisponível ou evidência ausente: ninguém publica parecer, e a trava recusa pela falta. A escalada segue a regra das rodadas acima. No XET o marcador de QA está sempre configurado; uma correção que mude o diff pede novo parecer de QA ou nova dispensa, conforme o escopo.

Para cada marcador, a trava lê o comentário mais recente e aceita o `approve` no último commit do PR ou, carregado, num commit anterior `A`, quando as duas condições valem:

- todos os commits entre `A` e o head são merges da develop: cada um tem exatamente dois pais, e o segundo deles está na develop;
- o `patch-id` do diff da PR contra a develop da época é igual em `A` e no head. O diff é o `git diff <merge-base>..<commit>` e o `patch-id` é comparado com `--verbatim`: espaço e recuo contam.

Quando carrega um approve, a trava imprime, antes do `CLEARED`, a linha `APPROVE CARRIED: <A> → <head>, diff igual (<marcador>)`, com os dois shas em 7 caracteres, uma linha por marcador carregado; elas vão no comentário de decisão do PR. Se não conseguir calcular o `patch-id` — falha ao buscar a develop ou um dos commits, sha desconhecido, diff ou `patch-id` vazio —, a trava recusa e chama a pessoa.

O que decide é o diff, não o histórico: se a develop mexer até umas 3 linhas perto das mudanças da PR, mesmo sem conflito, o diff contra a develop nova muda e o approve anterior deixa de valer. Conflito resolvido à mão sempre muda o diff, então sempre pede approve novo. O approve só é carregado quando a develop mexeu longe das linhas da PR. A regra vale para cada um dos pareceres, separadamente, inclusive o do QA.

Os revisores dependem de quem implementou o ticket:

| Implementador | Tickets | Revisor de Padrões | Revisor de Spec |
|---|---|---|---|
| Franco (@senior-dev) | bugs e `risk:high` | Ciely (@senior-reviewer) | revisor de Spec do Franco (@senior-spec-reviewer) |
| Jorge (@dev) | `risk:low` e `risk:medium` | Gean (@dev-reviewer) | revisor de Spec do Jorge (@dev-spec-reviewer) |

O QA independente não depende do implementador: roda em instância própria no T3, conforme `docs/agents/commands.md`, e o parecer dele também é exigido pela trava.

O implementador manda o PR aos dois revisores ao mesmo tempo e só devolve `approved PR #<PR>` com os dois aprovando. Os dois eixos rodam em qualquer risco, inclusive `risk:low`. O PR de docs do Writer continua com um revisor só (Milton, @milton), que roda os dois eixos em sequência e publica os dois pareceres, com os mesmos marcadores de Padrões e de Spec; a trava continua exigindo o parecer de QA ou a dispensa de quem coordena. O script não confere quem escreveu o comentário (todos os agentes comentam pela mesma conta); quem manda o PR aos revisores certos é o implementador, e quem coordena confere, inclusive o parecer de QA. O resto da trava não muda: CI verde, nenhum teste removido, um único ticket, áreas sensíveis e a regra do `risk:high` (sem a pessoa só no modo comando, e nunca em `docs/agents/`, `.github/`, `AGENTS.md` nem `CLAUDE.md`).

```marker
<!-- REVIEWER-VERDICT:standards -->
<!-- REVIEWER-VERDICT:spec -->
<!-- QA-VERDICT -->
```
