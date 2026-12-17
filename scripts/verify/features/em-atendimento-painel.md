# Painel de Chamados com Em atendimento

O painel da direita da tela Chamados tem as abas Fila, Pendentes, Em atendimento e Histórico (esta só com chamado aberto). A aba Em atendimento lista quem está atendendo no setor, da mesma forma que a aba de mesmo nome do bloco "Ao vivo" de Atendimentos, e clicar numa linha abre a conversa numa janela só de leitura, sem trocar de rota.

## Sub-features

- [jornada] Sem chamado aberto, o painel tem Fila, Pendentes e Em atendimento, sem Assuntos nem Histórico; com chamado aberto, entram as quatro abas, no leitor de tela "Fila, pendentes, em atendimento e histórico".
- [jornada] Em atendimento mostra contato, protocolo, órgão ou "Não cadastrado", responsável ou o selo "Você" e há quanto tempo está em atendimento, mais recentes primeiro pela chegada.
- [jornada] A lista se atualiza sozinha quando um chamado é assumido, sem recarregar.
- [jornada] Clicar numa linha abre a janela de visualizar só de leitura daquele chamado, sem trocar de rota; fechar devolve o foco à linha e o painel continua onde estava.
- [não coberto] Seletor Setor do administrador, supervisor e atendente no recorte do setor, paginação de 5 com altura fixa e quatro abas cabendo no painel de 320px e no celular nos três tamanhos de texto (`conversas.spec.ts`, `historico-contato.spec.ts`).

## How to get to it

1. Entre como atendente de um setor com chamados em atendimento e outro na fila.
2. Na tela Chamados, clique na aba **Em atendimento** do painel da direita: as linhas trazem as informações do Ao vivo de Atendimentos, com o selo "Você" no que é seu.
3. Assuma outro chamado pela Fila (ou pela API): a nova linha aparece sem recarregar.
4. Clique numa linha de Em atendimento: a conversa abre em janela só de leitura sobre a tela, e fechar (Esc ou X) devolve o foco à linha.

## Driving it

```bash
scripts/verify/scripts/drive.sh em-atendimento-painel
```

- O setor e as pessoas vêm de `t.seedSector`; os chamados em atendimento são preparados pela API da pessoa do setor (`t.apiAs`, `assign`) e a mensagem chega pelo adaptador falso (`t.phone(setor).receive(...)`).
- O painel é `panelOf(page)`, com nome acessível "Fila, pendentes, em atendimento e histórico"; a aba Em atendimento tem nome acessível "Em atendimento" e a lista é `getByRole('list', { name: 'Chamados em atendimento' })`.
- A janela só de leitura é `getByRole('dialog', { name: <contato> })`, com `getByRole('status', { name: 'Só leitura' })`.

## Gotchas

- O painel só aparece inteiro abaixo de `xl` pela aba Fila do bloco "Mostrar"; a jornada usa o tamanho de desktop.
- A página da aba Em atendimento é só estado da tela: o endereço não ganha parâmetro ao paginar.
- A linha de Em atendimento não é link para `/chamados/:id`: o clique abre a janela de visualizar e mantém a rota e o chamado aberto onde estavam.
- A lista mantém a altura fixa entre páginas e estados (cheia, com um item, vazia, com erro); a paginação fica no rodapé.

## Estado final observável

- **Tela:** o painel com Fila, Pendentes, Em atendimento e Histórico com chamado aberto; a lista de Em atendimento com o novo chamado assumido ao vivo; a janela Visualizar fechada com o foco de volta na linha.
- **`tickets`:** os três chamados do setor em `in_progress`, com o responsável que assumiu.
