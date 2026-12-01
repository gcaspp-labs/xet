# Histórico do contato na tela Chamados

O painel da direita da tela Chamados ganha a aba **Histórico**: os chamados do contato do chamado aberto, com busca por texto no que já foi dito, nas transcrições dos áudios, no assunto e na resolução. Cada resultado mostra um trecho de onde o termo apareceu, e clicar abre o chamado com o "Voltar" para a conversa de onde saiu.

As regras de produto estão em `docs/features/queue.md` (regra 21) e `docs/features/conversation.md` (regras 16 e 39). A busca no backend é do ticket #581; a transcrição entra com a #583.

## Sub-features

- [jornada] A aba aparece com um chamado aberto e some sem chamado; no celular entra na mesma fileira das outras abas do painel, e as quatro cabem sem cortar o texto.
- [jornada] A lista mostra os chamados do contato, do mais recente ao mais antigo, com protocolo, situação, setor, órgão com município, chegada, responsável e assunto, e o chamado aberto marcado como "Este chamado".
- [jornada] A busca filtra com 2 caracteres ou mais; com 1 caractere a lista continua completa.
- [jornada] Cada resultado mostra o achado que o backend escolheu, numa linha com a origem e o trecho, com o termo destacado: mensagem (entre aspas), transcrição, assunto ou resolução.
- [jornada] Sem resultado, a tela mostra o termo buscado e limpa a busca num clique.
- [jornada] Clicar num encerrado abre `/atendimentos/:id` com o "Voltar" para a conversa; trocar de chamado atualiza o contato e limpa a busca.
- [não coberto] A paginação de 20 com "Carregar mais" num contato com mais de 20 chamados (`historico-contato.spec.ts` usa 5).
- [não coberto] O contato só com o chamado aberto e a lista vazia devolvida pelo backend, o filtro de setores do usuário e o administrador vendo todos (`historico-contato.spec.ts` cobre o primeiro chamado).
- [jornada] A busca acha o termo dito num áudio recebido cuja transcrição está pronta, e o resultado mostra "Transcrição: <trecho>".
- [não coberto] Áudio sem transcrição concluída não casa pela transcrição (`TestContactHistorySearchSkipsUnfinishedTranscriptions` e `TestContactHistorySearchSkipsTranscriptionOfDeletedAudio`, só integração).

## How to get to it

1. Entre como atendente de um setor com um contato que já teve chamados encerrados.
2. Em Chamados, assuma o chamado do contato na Fila: a aba Histórico aparece no painel da direita.
3. Clique em Histórico e busque um termo, por exemplo "boleto" ou "teste do audio": a lista mostra os chamados com o trecho encontrado.
4. Clique num resultado encerrado: a ficha abre em Atendimentos; use "Voltar ao histórico" para retornar à conversa.
5. Assuma o chamado de outro contato: a aba mostra o novo contato e a busca volta vazia.

## Driving it

```bash
scripts/verify/scripts/drive.sh historico-do-contato-na-tela-chamados
```

- O setor, o órgão e o contato vêm de `t.seedSector()`, `t.seedOrganization()` e `t.customer()`. O contato é cadastrado pela API porque o encerramento exige contato cadastrado e ligado a um órgão.
- Os quatro chamados encerrados de texto são preparação, pela API (`assign` e `close`), cada um com o termo num lugar: mensagem e assunto, assunto, resolução. O quinto é um áudio recebido pela rota de teste, transcrito pelo serviço falso (`/api/test/transcriber`) e encerrado, com o termo só na transcrição. O sexto fica na fila e é assumido pela tela; é o "Este chamado".
- A lista é o `getByRole('list', { name: 'Chamados do contato' })` dentro do `panelOf(page)`; a busca é o `searchbox` "Buscar no histórico do contato".
- No celular, o painel abre pela aba Fila do bloco "Mostrar", e a jornada confere que a fileira de quatro abas não passa da largura do painel.

## Gotchas

- O achado é do backend: a tela não escolhe entre mensagem, transcrição, assunto e resolução. No chamado com o termo nos quatro lugares, vale a mensagem.
- A transcrição é pedida pela API e processada pela fila do backend: a jornada espera o estado `done` antes de encerrar o chamado do áudio.
- A busca não fica no endereço nem é guardada entre chamados; trocar de chamado limpa o campo e a lista volta à página 1.
- O encerramento exige módulo e órgão; a jornada pega o id do módulo e do órgão no banco antes de encerrar.
- O mesmo texto em duas mensagens não pode usar o mesmo `externalMessageId` na recepção falsa: a jornada numera cada mensagem.
- A aba não aparece sem chamado aberto; a jornada confere isso antes de assumir.

## Estado final observável

- **Tela:** a aba Histórico com os seis chamados e "Este chamado"; os trechos de mensagem, transcrição, assunto e resolução; o vazio com o termo e a busca limpa; a ficha do encerrado com o "Voltar"; o contato trocado com "Primeiro chamado deste contato"; o painel no celular com as quatro abas.
- **`tickets`:** cinco chamados encerrados e um aberto para o contato do histórico, no setor preparado.
