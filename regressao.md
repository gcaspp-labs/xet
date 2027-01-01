# Prova de regressão do teste "resposta legada"

Commit `b0cb60688e459a0fa146ac9c0cea331745707125`, `--repeat-each=5`, sem espera fixa no teste. Cópia temporária via `git archive`; única mudança: remoção de `!confirmed.has(message.id) &&` em `TicketPage.tsx`.

## com filtro

```text
  ✓  2 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (1.8s)
  ✓  1 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (1.9s)
  ✓  3 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (1.9s)
  ✓  4 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (1.8s)
  ✓  5 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (1.6s)
  5 passed (10.7s)
```

## sem filtro

```text
  ✘  2 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (6.6s)
  ✘  1 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (6.8s)
  ✘  3 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (6.6s)
  ✘  4 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (6.7s)
  ✘  5 [chromium] › e2e/conversation.spec.ts:848:1 › resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação (1.5s)
    Expected: 1
    Received: 2
    > 898 |   await expect(message).toHaveCount(1)
    Expected: 1
    Received: 2
    > 898 |   await expect(message).toHaveCount(1)
    Expected: 1
    Received: 2
    > 898 |   await expect(message).toHaveCount(1)
    Expected: 1
    Received: 2
    > 898 |   await expect(message).toHaveCount(1)
    Expected: "Enviada"
    > 887 |   await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
  5 failed
```
