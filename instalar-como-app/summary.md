# Jornada instalar-como-app: PASSOU

Commit `eaf0b180fa43dbb27dd7c48871e4259d61ae3f52`, início 2026-12-31T20:17:08.738Z, duração 1 s.

### Passos

1. ok: Preparar um setor com um atendente (282 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (47 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (67 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (49 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (176 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (83 ms)

### Estado final observado

Guardado no aparelho:

```json
{
  "caches": [],
  "controlling": true,
  "serviceWorkers": [
    "/sw.js"
  ]
}
```

Chamados do setor (banco):

```json
[]
```
