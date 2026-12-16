# Histórico do contato na tela Chamados

O painel da direita da tela Chamados ganha a aba **Histórico**: os chamados encerrados resolvidos do contato do chamado aberto, sem o chamado atual, com busca por texto no que já foi dito, nas transcrições dos áudios, no assunto e na resolução. Cada card mostra protocolo, situação, setor, assunto, resolução e responsável com data/hora, e tem o botão Visualizar, que abre a conversa e os dados do encerramento numa janela só de leitura, sem trocar de rota.

As regras de produto estão em `docs/features/queue.md` (regra 21) e `docs/features/conversation.md` (regras 16 e 39). A busca no backend é do ticket #581; a transcrição entra com a #583; o filtro de encerrados resolvidos, o card novo e o Visualizar entram com a spec #925.

## Sub-features

- [jornada] A aba aparece com um chamado aberto e some sem chamado; no celular entra na mesma fileira das outras abas do painel, e as quatro cabem sem cortar o texto.
- [jornada] A lista mostra só os chamados encerrados resolvidos do contato, do mais recente ao mais antigo, sem o chamado atual: protocolo e a pílula Encerrado, setor, assunto, resolução e o rodapé à direita com responsável e data/hora do encerramento; sem órgão, sem município e sem "Este chamado". O protocolo não é link e o card tem o botão Visualizar (ícone de olho, com nome acessível "Visualizar chamado <protocolo>").
- [jornada] A busca filtra com 2 caracteres ou mais, só dentro dos encerrados resolvidos; com 1 caractere a lista continua completa.
- [jornada] Cada resultado mostra o achado que o backend escolheu, numa linha com a origem e o trecho, com o termo destacado: mensagem (entre aspas), transcrição, assunto ou resolução.
- [jornada] Sem resultado, a tela mostra o termo buscado e limpa a busca num clique.
- [jornada] Visualizar abre a janela só de leitura por cima da tela, sem trocar a rota, com a conversa e, no encerrado, os Detalhes do encerramento; não oferece envio, edição, exclusão, reação, encerramento nem correção. Fecha por Esc, X e clique fora, devolve o foco ao botão Visualizar que a abriu e mantém a tela e a rolagem onde estavam; no celular ocupa a tela inteira.
- [não coberto] A paginação de 20 com "Carregar mais" num contato com mais de 20 encerrados resolvidos (`historico-contato.spec.ts` cobre).
- [não coberto] O filtro de setores do usuário e o administrador vendo todos.
- [jornada] O contato só com o chamado aberto, sem busca, mostra "Primeiro chamado deste contato. O histórico começa aqui.".
- [jornada] A busca acha o termo dito num áudio recebido cuja transcrição está pronta, e o resultado mostra "Transcrição: <trecho>".
- [não coberto] Áudio sem transcrição concluída não casa pela transcrição (`TestContactHistorySearchSkipsUnfinishedTranscriptions` e `TestContactHistorySearchSkipsTranscriptionOfDeletedAudio`, só integração).
- [não coberto] A janela Visualizar aberta para chamado em andamento (uso futuro da aba Em atendimento) (`historico-contato.spec.ts` cobre com a resposta da API substituída).

## How to get to it

1. Entre como atendente de um setor com um contato que já teve chamados encerrados resolvidos.
2. Em Chamados, assuma o chamado do contato na Fila: a aba Histórico aparece no painel da direita.
3. Clique em Histórico e busque um termo, por exemplo "boleto" ou "teste do audio": a lista mostra os chamados com o trecho encontrado.
4. Clique no Visualizar de um card encerrado: a janela só de leitura abre sobre a tela; feche com Esc, X ou clique fora e confira o foco no botão que a abriu.
5. Assuma o chamado de outro contato, sem encerrados resolvidos: a aba mostra o começo do histórico e a busca volta vazia.

## Driving it

```bash
scripts/verify/scripts/drive.sh historico-do-contato-na-tela-chamados
```

- O setor, o órgão e o contato vêm de `t.seedSector()`, `t.seedOrganization()` e `t.customer()`. O contato é cadastrado pela API porque o encerramento exige contato cadastrado e ligado a um órgão.
- Os quatro chamados encerrados de texto são preparação, pela API (`assign` e `close`), cada um com o termo num lugar: mensagem e assunto, assunto, resolução. O quinto é um áudio recebido pela rota de teste, transcrito pelo serviço falso (`/api/test/transcriber`) e encerrado, com o termo só na transcrição. O sexto fica na fila e é assumido pela tela; ele é o chamado atual e não aparece no Histórico.
- A lista é o `getByRole('list', { name: 'Chamados do contato' })` dentro do `panelOf(page)`; a busca é o `searchbox` "Buscar no histórico do contato"; o botão de cada card tem o nome acessível "Visualizar chamado <protocolo>".
- No celular, o painel abre pela aba Fila do bloco "Mostrar", e a jornada confere que a fileira de quatro abas não passa da largura do painel e que a janela Visualizar ocupa a tela inteira.

## Gotchas

- O achado é do backend: a tela não escolhe entre mensagem, transcrição, assunto e resolução. No chamado com o termo nos quatro lugares, vale a mensagem.
- A transcrição é pedida pela API e processada pela fila do backend: a jornada espera o estado `done` antes de encerrar o chamado do áudio.
- A busca não fica no endereço nem é guardada entre chamados; trocar de chamado limpa o campo e a lista volta à página 1.
- O encerramento exige módulo e órgão; a jornada pega o id do módulo e do órgão no banco antes de encerrar.
- O mesmo texto em duas mensagens não pode usar o mesmo `externalMessageId` na recepção falsa: a jornada numera cada mensagem.
- A aba não aparece sem chamado aberto; a jornada confere isso antes de assumir.
- Mesclado, cancelado, transferido e ativo ficam fora do Histórico; o Visualizar das listas da ficha e o teste de filtro estão nos `frontend/e2e/historico-contato.spec.ts` e `ficha-atendimento.spec.ts`.

## Estado final observável

- **Tela:** a aba Histórico com os cinco chamados encerrados resolvidos sem o chamado atual; os cards novos com Visualizar; os trechos de mensagem, transcrição, assunto e resolução; o vazio com o termo e a busca limpa; a janela Visualizar só de leitura sobre a tela; o contato trocado com "Primeiro chamado deste contato"; o painel e a janela no celular.
- **`tickets`:** cinco chamados encerrados e um aberto para o contato do histórico, no setor preparado.
