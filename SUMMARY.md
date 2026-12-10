# Verification run-20261209-205158

Commit: aa2026e9455a3948ced3eaa1c0c77c242c802d9d. Worktree: clean. Level: journeys.

Instância isolada da pasta `xet-franco` (banco :25640, backend :28290, CNPJ falso :28291, frontend :25373), WhatsApp pelo adaptador falso. Os três fluxos escolhidos são os do mapa de fluxos que o diff toca: a tela Sistema legado (lote, chave do automático) e a coluna Status no legado em Atendimentos. Depois da verificação, só o teste ponta a ponta `frontend/e2e/legacy-launch.spec.ts` mudou (asserção da regra nova de perfil); o código de produto é o de `aa2026e`.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| lancamento-em-lote | proved | `lancamento-em-lote/` |
| chave-automatico | proved | `chave-automatico/` |
| status-e-envio-individual-em-atendimentos | proved | `status-e-envio-individual-em-atendimentos/` |

## Comparison with the design

O ticket não tem seção `Design`; o protótipo e as capturas são da #770, que não está nesta PR.

## Not proved

- O alcance por perfil e o filtro por usuário não têm tela nesta PR (#770): a jornada entra como administrador. A regra nova, de atendente e supervisor, está provada pelos testes de integração do backend (`TestLegacyLaunchBatchAndStatusFollowTheProfile`, `TestLegacyLaunchUserFilter`, `TestLegacyLaunchFilterUsersRoute`).
- A marcação de Lançado manualmente na tela e o robô real continuam como na #767; aqui se confere que o manual não entra no lote, na contagem nem nos erros.
- WhatsApp real não é usado; o adaptador falso cobre a conversa.

## Errors in the log

- Quatro linhas `level=ERROR` no fim do `backend.log` (`count dashboard pending tickets`, `dashboard arrivals`, `search organizations`, `list dashboard tickets`), todas `context canceled`: são as requisições em voo quando a jornada fecha a página. Nenhuma outra linha de erro nos logs do backend, do banco, do CNPJ falso ou do frontend.
