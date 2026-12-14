# Protótipo #857 — janela "Encerrar chamado" (e as que usam ClosingFields)

Redesenho das três janelas que compartilham `ClosingFields`: Encerrar chamado (`ClosingSheet`),
Corrigir atendimento (`CorrectionSheet`) e Registrar atendimento avulso (`PhoneRegistrationSheet`).
Descartável, fora da main.

## O que muda

- Janela mais larga: **720px** por padrão (até 92vw), contra 460px hoje. No celular continua tela cheia.
- **Resolução** com mais altura (`min-h-40`, cerca de 5 linhas) e largura total.
- **Sem as duas frases de dica**: "Trocar o órgão vale só para este chamado." e "Alterações de horário ficam registradas no histórico de auditoria."
- Layout reorganizado para aproveitar a largura, mantendo a ordem lógica:
  - resumo Contato / Setor / Atendente em 3 colunas;
  - Módulos em largura total;
  - Assunto e Soluções sugeridas lado a lado (Soluções só aparece quando há);
  - Resolução em largura total;
  - Órgão, Início e Fim na mesma linha;
  - em Registrar atendimento avulso: Setor e Contato lado a lado no topo, Órgão primeiro como hoje, e Início/Fim no fim; Motivo da correção no fim em Corrigir atendimento.

## Versões do campo Módulos (`?variant=`)

- **A — combo com caixas de marcar dentro e os escolhidos como etiquetas no campo.** O campo fica sempre baixo; a lista abre com `Checkbox` de `ui/checkbox`, rola depois de ~8 itens e traz "N de 15 selecionados" e Limpar. As etiquetas no campo podem ser removidas no ×.
- **B — etiquetas clicáveis lado a lado, quebrando linha.** Todas as opções visíveis; clicar marca/desmarca (pílula cheia com ✓ quando marcada).
- **C — caixas de marcar em 3 colunas.** `Checkbox` de `ui/checkbox` em grade de 3 colunas no computador (1 no celular).

## Como rodar

```bash
make dev-restart
```

Abrir `http://localhost:5473/?prototype=857&variant=A` (troque `variant` para `B` ou `C`; `janela=corrigir|avulso`; `tema=escuro`). A barra flutuante troca de versão e de janela.

## Capturas (desktop 1440x1000)

- `857-01-A-combo.png` — Encerrar chamado, versão A
- `857-02-A-combo-aberto.png` — versão A com a lista aberta
- `857-03-A-muitos-selecionados.png` — versão A com 8 módulos marcados (etiquetas quebrando linha)
- `857-04-B-etiquetas.png` — Encerrar chamado, versão B
- `857-05-C-colunas.png` — Encerrar chamado, versão C
- `857-06-corrigir-A.png` — Corrigir atendimento, versão A (Motivo da correção no fim)
- `857-07-corrigir-C.png` — Corrigir atendimento, versão C
- `857-08-avulso-B.png` — Registrar atendimento avulso, versão B
- `857-09-avulso-A.png` — Registrar atendimento avulso, versão A
- `857-10-escuro-C.png` — tema escuro, versão C
