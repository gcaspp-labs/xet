# Usuários e acesso

Como cada funcionário entra no sistema e o que cada papel pode fazer. Vale para atendentes, supervisores e administradores.

## Regras

1. Cada funcionário tem login individual, com e-mail e senha.
2. Não há recuperação automática de senha: administradores e supervisores redefinem a senha quando necessário. Quem redefine digita a nova senha e a repassa ao usuário, e as sessões abertas dele são encerradas. Qualquer usuário também troca a própria senha em Configurações › Alterar senha, informando a senha atual: as outras sessões dele são encerradas e a atual continua. Senha atual errada é recusada e não conta como tentativa de login (regras 6 e 7); a nova senha não pode ser igual à atual.
3. A senha tem no mínimo 8 caracteres, com ao menos uma letra maiúscula, uma minúscula, um número e um caractere especial. É a regra de complexidade adotada pela empresa, como recomenda o guia de segurança da ANPD para agentes de pequeno porte (item 41). Acima de 72 bytes a senha é recusada, com o aviso de que pode ter no máximo 72 caracteres: é o limite do bcrypt, que é como o sistema guarda a senha.
4. A senha não pode ser comum ou fácil de adivinhar (NIST SP 800-63B-4): o sistema recusa senhas de uma lista própria, inclusive com variações de maiúsculas, com números e símbolos no começo ou no fim, ou com letras trocadas por símbolos (`Senha@123`, `P@ssw0rd1!`).
5. As regras de senha valem ao cadastrar, ao redefinir e ao trocar a própria senha; senhas já gravadas continuam valendo.
6. Depois de 5 tentativas de login erradas seguidas com o mesmo e-mail, ou 30 vindas do mesmo IP, o login fica bloqueado por 15 minutos, mesmo com a senha certa. O limite por IP é maior porque um escritório costuma sair por um único IP. Como o limite do IP é contado antes de conferir a senha, num escritório que compartilha o IP um login com a senha certa pode ser bloqueado quando já há 30 conferências em andamento no mesmo instante — na prática, só num ataque de senhas ou com 30 logins simultâneos.
7. Tentativas erradas com mais de 15 minutos deixam de contar, e o login certo zera a contagem do e-mail. E-mail não cadastrado conta da mesma forma, para a resposta não revelar quais e-mails existem.
8. Muitos logins ao mesmo tempo podem ser recusados por instantes, com o aviso "Muitos acessos ao mesmo tempo. Tente de novo em instantes.": o sistema confere até 4 logins por vez, e quem não consegue uma vaga em 5 segundos é recusado. Essa recusa não conta como tentativa errada, nem do e-mail nem do IP (regras 6 e 7).
9. Não há botão de desbloqueio: redefinir a senha do usuário libera o e-mail dele na hora.
10. A sessão expira após 12 horas sem uso, e cada acesso renova o prazo. Sair encerra a sessão imediatamente. Sessões expiradas são apagadas periodicamente, mesmo de quem não volta a entrar.
11. Cada usuário pertence a um único setor, como atendente ou supervisor, e vê apenas as filas e os atendimentos do próprio setor.
12. O administrador funciona como supervisor global: acessa todos os setores, além da administração do sistema.
13. As permissões de cada papel seguem a tabela abaixo. Toda permissão é conferida no backend; a tela só reflete a regra. Enviar, editar, excluir, reagir e encerrar exigem o chamado em atendimento com o usuário como responsável. O pendente é só leitura até ser retomado: não recebe envio, edição, exclusão, reação, encerramento, cancelamento, devolução à fila nem transferência. Editar ou excluir uma mensagem exige ser o responsável atual do chamado em atendimento e ter acesso ao setor dele; consultar as versões e a exclusão de uma mensagem é só leitura e segue o acesso ao chamado.

## Permissões

| Ação | Atendente | Supervisor | Administrador |
| --- | --- | --- | --- |
| Ver fila e chamados | Próprio setor | Próprio setor | Todos os setores |
| Assumir, responder, transferir, encerrar | Próprio setor | Próprio setor | Todos os setores |
| Colocar como pendente | Só sendo o responsável | Só sendo o responsável | Só sendo o responsável |
| Retomar pendente | Próprio setor | Próprio setor | Todos os setores |
| Retomar chamado a partir de um chamado novo | Só sendo o responsável | Só sendo o responsável | Só sendo o responsável |
| Mesclar atendimento encerrado em pendente | Só os que encerrou | Próprio setor | Todos os setores |
| Editar ou excluir mensagem enviada pelo XET | Só sendo o responsável | Só sendo o responsável | Só sendo o responsável |
| Consultar versões e exclusão de uma mensagem | Próprio setor | Próprio setor | Todos os setores |
| Cancelar chamado na fila | Próprio setor | Próprio setor | Todos os setores |
| Cancelar ou devolver à fila chamado em atendimento | Só sendo o responsável | Próprio setor | Todos os setores |
| Corrigir chamado encerrado | Só os que encerrou | Próprio setor | Todos os setores |
| Ver o dashboard do atendimento e as listas ao vivo de Atendimentos | Próprio setor (só as listas ao vivo) | Próprio setor | Todos os setores |
| Gerenciar módulos | — | Próprio setor | Todos os setores |
| Gerenciar assuntos e soluções pela tela | — | Próprio setor | Todos os setores |
| Adicionar assunto ou solução ao salvar o formulário | Quem pode salvar o formulário | Quem pode salvar o formulário | Quem pode salvar o formulário |
| Redefinir senha | — | Usuários do próprio setor | Todos |
| Alterar a própria senha | Sim | Sim | Sim |
| Conectar e desvincular número (QR code) e ver status | — | Próprio setor | Todos os setores |
| Cadastrar setores e usuários | — | — | Sim |
| Cadastrar contatos e vinculá-los a um órgão | Sim | Sim | Sim |
| Alterar setores e módulos do contato | Próprio setor | Próprio setor | Todos os setores |
| Importar contatos do WhatsApp do setor | Próprio setor | Próprio setor | Todos os setores |
| Cadastrar e editar órgãos | — | Sim | Sim |
| Consultar CNPJ no cadastro de órgão | — | Sim | Sim |

Transferir entre atendentes: o responsável transfere o próprio chamado; supervisor (do setor) e administrador transferem qualquer chamado em atendimento. O destino é um usuário ativo do setor do chamado (atendente ou supervisor).

Encerrar: somente o responsável pelo chamado em atendimento, inclusive quando é supervisor ou administrador.

Pendente: colocar como pendente é só para o responsável pelo chamado em atendimento; retomar pela lista é para quem pode assumir um chamado na fila do setor (o administrador, em todos); retomar a partir de um chamado novo é só para o responsável por ele; e mesclar um atendimento encerrado num pendente é para quem pode corrigir esse atendimento (regra 14 de [closing.md](closing.md)).

Editar e excluir mensagem: somente o responsável atual do chamado em atendimento, sobre mensagem enviada pelo XET, inclusive uma enviada por um responsável anterior; supervisor e administrador também precisam ser o responsável. As regras de prazo, estado e alcance estão em [conversation.md](conversation.md), regras 30 a 35.

## Fora do escopo / limites conhecidos

- Não há autenticação em dois fatores.

## Relacionado

- Dados: `users`, `sessions`, `login_attempts`. ADRs: 0004 (IP real do login atrás do túnel).

## Histórico

- 2026-11-11: regras migradas do `spec.md` (Usuários e acesso). A tabela de permissões veio de `docs/data-model.md`.
- 2026-11-19: troca da própria senha em Configurações (regras 2 e 5, tabela de permissões) ([#259](https://github.com/gcaspp-labs/xet/issues/259)).
- 2026-11-20: regra 12 e tabela de permissões alteradas (editar e excluir mensagem exige ser o responsável e ter acesso ao setor; consulta de versões é só leitura); spec [#290](https://github.com/gcaspp-labs/xet/issues/290), tickets [#292](https://github.com/gcaspp-labs/xet/issues/292) e [#294](https://github.com/gcaspp-labs/xet/issues/294), PRs [#301](https://github.com/gcaspp-labs/xet/pull/301) e [#305](https://github.com/gcaspp-labs/xet/pull/305).
- 2026-11-25: regra 12 e tabela de permissões alteradas (pendente: colocar, retomar pela lista, retomar a partir de um chamado novo e mesclar em pendente; envio, edição, exclusão e reação só em chamado em atendimento); spec [#332](https://github.com/gcaspp-labs/xet/issues/332), tickets [#333](https://github.com/gcaspp-labs/xet/issues/333), [#334](https://github.com/gcaspp-labs/xet/issues/334), [#335](https://github.com/gcaspp-labs/xet/issues/335) e [#341](https://github.com/gcaspp-labs/xet/issues/341), PRs [#369](https://github.com/gcaspp-labs/xet/pull/369), [#386](https://github.com/gcaspp-labs/xet/pull/386), [#397](https://github.com/gcaspp-labs/xet/pull/397) e [#401](https://github.com/gcaspp-labs/xet/pull/401). A regra 12 dizia "As permissões de cada papel seguem a tabela abaixo. Toda permissão é conferida no backend; a tela só reflete a regra. Editar ou excluir uma mensagem exige ser o responsável atual do chamado em atendimento e ter acesso ao setor dele; consultar as versões e a exclusão de uma mensagem é só leitura e segue o acesso ao chamado.".
- 2026-11-30: regra 6 acrescentada com o aviso de que, num escritório que compartilha o IP, um login com a senha certa pode ser bloqueado quando já há 30 conferências em andamento no mesmo instante ([#535](https://github.com/gcaspp-labs/xet/issues/535), PR [#551](https://github.com/gcaspp-labs/xet/pull/551)).
- 2026-12-01: regra 8 acrescentada (muitos logins ao mesmo tempo podem ser recusados por instantes, com aviso próprio e sem contar como tentativa) e as regras 8 a 12 renumeradas para 9 a 13; ticket [#555](https://github.com/gcaspp-labs/xet/issues/555).
- 2026-12-08: a regra 3 ganhou o limite de 72 bytes da senha, com o aviso de 72 caracteres e o motivo (limite do bcrypt), que estava só num comentário do código; ticket [#694](https://github.com/gcaspp-labs/xet/issues/694).
- 2026-12-11: a linha "Ver o dashboard do atendimento" da tabela de permissões passa a dar ao atendente o próprio setor, só com as listas ao vivo; spec [#789](https://github.com/gcaspp-labs/xet/issues/789), PRs [#797](https://github.com/gcaspp-labs/xet/pull/797), [#798](https://github.com/gcaspp-labs/xet/pull/798), [#800](https://github.com/gcaspp-labs/xet/pull/800) e [#803](https://github.com/gcaspp-labs/xet/pull/803). A linha dizia "—" para o atendente.
- 2026-12-16: a linha "Ver o dashboard do atendimento" da tabela de permissões passa a citar também as listas ao vivo de Atendimentos, que agora ficam no alto dessa tela (o atendente não tem mais a tela Dashboard); spec [#892](https://github.com/gcaspp-labs/xet/issues/892), PRs [#903](https://github.com/gcaspp-labs/xet/pull/903), [#905](https://github.com/gcaspp-labs/xet/pull/905) e [#909](https://github.com/gcaspp-labs/xet/pull/909). A linha dizia "Ver o dashboard do atendimento".
