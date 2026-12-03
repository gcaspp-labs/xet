# Lançamento em lote no sistema legado

O administrador escolhe uma data no passado e põe na fila do robô do 4R todos os
atendimentos encerrados desde ela que ainda não foram lançados, e acompanha o
lançamento até o fim, tratando os erros de cadastro pelo **Tentar de novo**.

## Sub-features

- [jornada] O item **Sistema legado** fica no menu Configurações, abaixo de Usuários, e abre `/admin/legado`; só o administrador entra.
- [jornada] Sem a data, o **Subir lote** fica desabilitado e a tela convida a escolher a data.
- [jornada] Escolher a data mostra quantos chamados vão entrar, antes de confirmar.
- [jornada] A confirmação repete a contagem e a data e avisa que os já lançados não entram de novo; confirmar sobe o lote.
- [jornada] O andamento mostra **Lançado**, **Erro** e **A lançar**, com a barra e o total do lote, e se atualiza sozinho a cada 5 segundos.
- [jornada] O de-para faltando aparece na lista de erros com o protocolo, o contato com o órgão, o motivo em português e "—" nas tentativas; **Tentar de novo** devolve o chamado para **A lançar**.
- [não coberto] Erro passageiro (`unavailable`/`unknown_result`) na legenda "N aguardando nova tentativa automática (Xª de 5)": a jornada não deixa um lançamento nesse estado.
- [não coberto] O alerta de pausa e o botão **Retomar lançamentos** (#422) e a chave do lançamento automático (#418), que entram nesta tela nos tickets deles.
- [não coberto] A rota protegida para supervisor e atendente está em `frontend/e2e/legacy-launch.spec.ts`, não na jornada, porque a jornada entra só como administrador.

## How to get to it

1. Entre como administrador.
2. Abra **Configurações** no rodapé da barra lateral e escolha **Sistema legado**.
3. Em **Lançar em lote**, escolha a data em **Encerrados desde**. A contagem aparece ao lado.
4. Clique em **Subir lote** e confirme na janela.
5. No **Andamento**, acompanhe **Lançado**, **Erro** e **A lançar**; em **Lançamentos com erro**, corrija o cadastro e clique em **Tentar de novo** no item.

## Driving it

```bash
scripts/verify/scripts/drive.sh lancamento-em-lote
```

- Menu: `getByRole('button', { name: 'Configurações' })` e `getByRole('menuitem', { name: 'Sistema legado' })`.
- Lote: `getByLabel('Encerrados desde')` (input de data, `AAAA-MM-DD`), `getByRole('button', { name: 'Subir lote' })` e a janela `getByRole('dialog', { name: 'Subir lote' })`.
- Andamento: `getByText(/chamados? no lote/)` e `getByRole('img', { name: /a lançar, de/ })` para a barra.
- Erros: `getByRole('row', { name: new RegExp(protocolo) })`, com `getByRole('button', { name: 'Tentar de novo o protocolo <protocolo>' })`.
- Robô: `POST http://127.0.0.1:28090/internal/legacy/next` e `/results` com `Authorization: Bearer xet-e2e-robot-token`, o mesmo token do `launch.sh` e de `internal/testapi`.

## Gotchas

- Pré-condições: o setor precisa de módulos (`seedSector({ modules })`), o contato precisa estar cadastrado com um órgão (o encerramento recusa contato sem cadastro) e o chamado precisa ser encerrado normalmente.
- O lote pega **todos** os chamados encerrados desde a data ainda sem lançamento, não só os da jornada. Em `drive.sh all`, jornadas anteriores deixam chamados encerrados que entram no mesmo lote; a jornada localiza a linha dela pelo protocolo.
- Sem de-para (usuário, módulo/Sistema, setor ou órgão), o robô não lança: o lançamento vira erro `mapping_missing`, que é o erro que a jornada prova. Por isso a tela mostra **Lançado** em 0 nesta jornada.
- O aparecimento do erro depende da atualização automática de 5 segundos; a espera da jornada é de 20 segundos.
- O protótipo aprovado (variante A) tem a chave do automático e o alerta de pausa, que ainda não existem nesta tela (tickets #418 e #422). A jornada não os procura.

## Estado final observável

- **Tela:** o andamento com o total do lote, **A lançar** de volta a 1 depois do **Tentar de novo**, e a lista de erros sem a linha do protocolo.
- **`legacy_launches`:** a linha do chamado com `status = 'pending'`, `attempts = 0`, `error_kind` nulo e `next_attempt_at` preenchido na hora do clique, sem espera.
- **`tickets`:** o chamado `closed` com `closure_type = 'resolved'` e o protocolo usado na linha da tela.
- **`organizations` e `contacts`:** o órgão do contato e o contato cadastrado no setor.
