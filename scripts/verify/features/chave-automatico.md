# Chave do lançamento automático no sistema legado

O administrador liga e desliga, em Configurações › Sistema legado, o
enfileiramento automático do atendimento encerrado. A chave salva na hora e
continua mostrando o estado real durante a pausa.

## Sub-features

- [jornada] A chave **Lançamento automático** fica no primeiro cartão da tela `/admin/legado`, antes do lote.
- [jornada] Desligada, a tela avisa que os chamados encerrados só entram na fila pelo lote.
- [jornada] Durante a pausa, a chave mostra o estado real, continua habilitada e não limpa a pausa.
- [jornada] Ligar salva na hora, sem deploy, e não mexe na pausa nem nas falhas seguidas.
- [jornada] Recarregar a página mantém o estado salvo.
- [jornada] Desligar de novo também não mexe na pausa.
- [não coberto] O alerta de pausa e o botão **Retomar lançamentos** (#422); a jornada grava a pausa pelo banco.
- [não coberto] O enfileiramento no encerramento, no telefone e na mesclagem: fica nos testes de integração e no `legacy-launch.spec.ts`.

## How to get to it

1. Entre como administrador.
2. Abra **Configurações** no rodapé da barra lateral e escolha **Sistema legado**.
3. No primeiro cartão, **Lançamento automático**, use a chave.
4. A mensagem abaixo da chave confirma **Lançamento automático ligado/desligado**.

## Driving it

```bash
scripts/verify/scripts/drive.sh chave-automatico
```

- Menu: `getByRole('button', { name: 'Configurações' })` e `getByRole('menuitem', { name: 'Sistema legado' })`.
- Chave: `getByRole('switch', { name: 'Desligado' })` e `getByRole('switch', { name: 'Ligado' })`.
- Confirmação: `getByText('Lançamento automático ligado')` e `getByText('Lançamento automático desligado')`.
- Estado inicial: `getByText('Os chamados encerrados só entram na fila pelo lote.')`.
- Pausa: `update legacy_launch_settings` pelo `docker exec ... psql` da execução, porque a rota da pausa é a #422.

## Gotchas

- A configuração é uma linha só (`legacy_launch_settings`, `id = 1`). A jornada limpa a chave e a pausa no fim, mesmo na falha, para não afetar `drive.sh all`.
- A pausa não tem rota nesta versão: a preparação entra direto no banco da execução. O que se prova é a chave, não a pausa.
- O `psql` da jornada usa a porta pelo `PGPORT` do contêiner do `launch.sh`; por isso o comando não repete `-p`.
- O enfileiramento de verdade com a chave ligada não é percorrido aqui: a jornada só confere a tela e a gravação da configuração.

## Estado final observável

- **Tela:** a chave **Desligado**, sem pausa, e o texto que manda os encerrados antigos para o lote.
- **`legacy_launch_settings`:** `automatic_enabled = false`, `paused_at`, `paused_reason` e `consecutive_failures` zerados.
