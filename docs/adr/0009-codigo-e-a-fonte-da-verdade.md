# O código é a fonte da verdade; sem comentários que expliquem o código

O código é a fonte da verdade do XET: nomes, tipos, assinaturas e testes dizem o que ele faz e por quê, e não se acrescentam comentários que expliquem o código. Um comentário que repete o que o código já diz fica desatualizado na primeira mudança e passa a mentir; e, quando o código não se explica sozinho, o comentário esconde o problema em vez de pedir um nome melhor, uma função menor ou uma estrutura mais clara.

O que o comentário carregaria de regra do projeto vai para `docs/features/`, para o `spec.md` ou para uma ADR, conforme o assunto. A regra fica num lugar só, ligado ao todo e revisável por quem não está lendo aquele arquivo; quem escreve código novo consulta esses documentos em vez de duplicar a regra no código.

A exceção são as anotações exigidas pelas ferramentas, que não são comentários para pessoas e não podem sair do código: o `-- name:` das consultas do sqlc, o `+goose` das migrações, as diretivas `//go:build`, `//go:generate` e `//go:embed`, o `//nolint`, o `//oxlint-disable`, o `/* prettier-ignore */`, o `// @ts-expect-error` e o cabeçalho `// Code generated ... DO NOT EDIT.` do código gerado.

## Consequências

- Uma revisão que peça um comentário pede, na verdade, código mais claro ou a regra escrita em `docs/features/`, no `spec.md` ou numa ADR.
- Os comentários que já existem no código não ficam protegidos por esta decisão: saem numa limpeza própria, sem que essa limpeza acrescente comentário novo.
- Quem lê o código encontra menos explicação ao lado da linha; em troca, a regra do projeto tem um lugar só para ser lida e mantida.
