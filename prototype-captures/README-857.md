# Protótipo #857 — janela "Encerrar chamado" (e as que usam ClosingFields)

Redesenho das três janelas que compartilham `ClosingFields`: Encerrar chamado (`ClosingSheet`),
Corrigir atendimento (`CorrectionSheet`) e Registrar atendimento avulso (`PhoneRegistrationSheet`).
Versão aprovada (Módulos em combo — opção A). Descartável, fora da main.

## O que muda

- Janela mais larga: **720px** por padrão (até 92vw), contra 460px hoje. No celular continua tela cheia.
- **Resolução** com mais altura (`min-h-40`, cerca de 5 linhas) e largura total.
- **Sem as duas frases de dica**: "Trocar o órgão vale só para este chamado." e "Alterações de horário ficam registradas no histórico de auditoria."
- Layout reorganizado para aproveitar a largura, mantendo a ordem lógica:
  - resumo Contato / Setor / Atendente em 3 colunas, com o Contato em duas linhas: nome numa linha e telefone embaixo, em texto menor e cor secundária (`caption text-ink-soft`);
  - Módulos em largura total, em **combo com caixas de marcar dentro e os escolhidos como etiquetas no campo** (opção A aprovada; `Checkbox` de `ui/checkbox`; a lista rola depois de ~8 itens, traz "N de 15 selecionados" e Limpar; as etiquetas podem ser removidas no ×);
  - Assunto e Soluções sugeridas lado a lado (Soluções só aparece quando há);
  - Resolução em largura total;
  - Órgão, Início e Fim na mesma linha;
  - em Registrar atendimento avulso: Setor e Contato lado a lado no topo (o cartão do Contato segue com nome e telefone embaixo em texto menor e secundário), Órgão primeiro como hoje, e Início/Fim no fim;
  - em Corrigir atendimento: Motivo da correção no fim (essa janela não tem resumo de Contato, igual a hoje).

## Como rodar

```bash
make dev-restart
```

Abrir `http://localhost:5473/?prototype=857` (ou `janela=corrigir|avulso` e `tema=escuro`). A barra flutuante troca de janela.

## Capturas (desktop 1440x1000)

- `857-01-encerrar.png` — Encerrar chamado, versão aprovada (Contato com nome e telefone em linhas separadas)
- `857-02-modulos-aberto.png` — combo de Módulos com a lista aberta
- `857-03-muitos-selecionados.png` — combo com 8 módulos marcados (etiquetas quebrando linha)
- `857-04-corrigir.png` — Corrigir atendimento (Motivo da correção no fim)
- `857-05-avulso.png` — Registrar atendimento avulso
- `857-06-escuro.png` — tema escuro
