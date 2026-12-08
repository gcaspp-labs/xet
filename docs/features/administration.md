# Administração

Cadastro de usuários, setores e módulos. O administrador cadastra usuários e setores; o supervisor cuida das listas do próprio setor.

## Regras

1. O administrador cadastra usuários, setores e permissões.
2. O supervisor gerencia a lista de módulos (sistemas) do próprio setor. As listas são cadastradas no sistema, sem precisar defini-las antes.
3. O supervisor gerencia também os assuntos e as soluções do próprio setor (ver [subjects.md](subjects.md)).
4. Setores são cadastrados e editados pelo nome e por um e-mail opcional, o e-mail universal do setor. Dois setores não podem ter o mesmo e-mail, sem diferenciar maiúsculas.
5. O e-mail do setor é só cadastro: o sistema não envia nada para ele.
6. Não há desativação de setor.
7. Ao cadastrar um usuário, o administrador digita a senha inicial, que segue a regra de complexidade (ver [access.md](access.md)), e a repassa ao usuário.
8. Cada usuário tem um apelido, que o cliente vê nas mensagens. Ao cadastrar, o formulário sugere o primeiro e o último nome enquanto o administrador digita ("Ana Maria Souza" sugere "Ana Souza"; nome de uma palavra só sugere essa palavra), e ele pode trocar a sugestão.
9. A sugestão de apelido para de acompanhar o nome assim que o campo é editado à mão. Na edição do usuário, mudar o nome não muda o apelido.
10. O apelido é opcional no formulário: salvo vazio, o sistema grava o primeiro e o último nome.
11. Apelidos não se repetem entre usuários, sem diferenciar maiúsculas e contando também os inativos. Apelido em uso é recusado com aviso.
12. Na implantação do apelido, cada usuário existente recebeu o primeiro e o último nome. Em caso de repetição, o mais antigo ficou com o apelido, e os demais receberam um número no fim ("Ana Souza 2"), que o administrador pode trocar.
13. Usuários não são excluídos, apenas desativados, e desativar encerra as sessões abertas.
14. O administrador não pode desativar a própria conta nem alterar o próprio papel, para não perder o acesso à administração.
15. A desativação ou a troca de setor de um usuário é recusada enquanto ele tiver chamados em atendimento, informando quantos são; os chamados precisam ser transferidos antes.
16. A tela de usuários é exclusiva do administrador, que a abre pelo menu Configurações.
17. A lista de usuários é paginada em 20 e ordena por Usuário (padrão), Papel, Setor ou Situação, como em [interface.md](interface.md); a coluna de ações não ordena. A busca procura por nome, apelido ou e-mail, sem diferenciar maiúsculas nem acentos, no servidor, antes de contar e paginar, e fica no endereço junto da página e da ordem (`?busca=`). Sem resultado, "Nenhum usuário encontrado."; sem usuários cadastrados, "Nenhum usuário cadastrado.".
18. Papel ordena por Administrador, Atendente e Supervisor; quem não tem setor aparece como "Todos" e fica por último por setor nas duas direções; a ordem por Situação põe os ativos primeiro na crescente e os inativos primeiro na decrescente. Ativos e inativos ficam na mesma lista, sem filtro separado, e no celular Papel e Setor viram a legenda "Atendente · Tributos Municipais" embaixo do nome.
19. O cadastro do setor tem o campo opcional **Setor no legado**, o setor correspondente no legado, que preenche o campo Setor do lançamento. Como o restante do cadastro de setor, é exclusivo do administrador.
20. O cadastro do módulo tem os campos opcionais **Sistema no legado** e **Setor no legado**, exclusivos do administrador e gravados por rotas próprias (`PUT /sectors/{sectorID}/modules/{moduleID}/legacy-system` e `PUT /sectors/{sectorID}/modules/{moduleID}/legacy-sector`); supervisor e atendente recebem 403. O Sistema preenche o campo Sistema do lançamento, e o Setor do módulo tem prioridade sobre o setor do chamado.
21. O supervisor salva nome e situação do módulo, sem os dois campos do legado; salvar assim preserva os valores já gravados, e um módulo novo pode ser salvo sem nenhum deles. O supervisor não vê os campos no formulário nem a linha "No legado" na lista.
22. O cadastro do órgão tem o campo opcional **Código no legado**, editado por supervisores e administradores, que preenche o campo Cliente do lançamento (ver [directory.md](directory.md)).
23. Os quatro campos de de-para são gravados sem espaços nas pontas; vazio grava nulo e só espaço é recusado. O valor não é único nem é validado contra o legado.
24. As listas de órgãos, setores e módulos mostram a linha "No legado: <valor>" embaixo do nome, só quando há valor. Em Módulos, a linha aparece só para o administrador e junta os dois valores preenchidos numa linha só ("Sistema X · Setor Y").
25. O módulo é salvo antes do de-para, que usa rotas próprias e exige o módulo já criado. Se o de-para falhar, o módulo continua salvo, o formulário avisa e salvar de novo completa o de-para no mesmo módulo, sem criar outro.

## Fora do escopo / limites conhecidos

- A redefinição de senha pelo supervisor existe na API, mas ainda não tem tela.

## Relacionado

- Dados: `users`, `sectors`, `modules`, `audit_logs`.

## Histórico

- 2026-11-11: regras migradas do `spec.md` (Usuários e acesso › Administração).
- 2026-11-22: regras 17 e 18 acrescentadas (lista de usuários paginada, ordenável e com busca por nome, apelido ou e-mail); spec [#125](https://github.com/gcaspp-labs/xet/issues/125), ticket [#130](https://github.com/gcaspp-labs/xet/issues/130), PR [#330](https://github.com/gcaspp-labs/xet/pull/330).
- 2026-12-03: regras 19 a 24 acrescentadas (Setor no legado do setor, Sistema e Setor no legado do módulo, Código no legado do órgão e a linha "No legado" nas listas); spec [#410](https://github.com/gcaspp-labs/xet/issues/410), ticket [#414](https://github.com/gcaspp-labs/xet/issues/414).
- 2026-12-08: regra 25 acrescentada (módulo salvo antes do de-para, que se completa no mesmo módulo depois de uma falha), que estava só num comentário do código; ticket [#695](https://github.com/gcaspp-labs/xet/issues/695), pela [#663](https://github.com/gcaspp-labs/xet/issues/663).
