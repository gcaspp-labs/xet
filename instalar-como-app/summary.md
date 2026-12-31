# Jornada instalar-como-app: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:53:53.126Z, duração 1 s.

### Passos

1. ok: Preparar um setor com um atendente (255 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (45 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (63 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (46 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (186 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (78 ms)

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
