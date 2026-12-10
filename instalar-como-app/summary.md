# Jornada instalar-como-app: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:34:23.249Z, duração 3 s.

### Passos

1. ok: Preparar um setor com um atendente (616 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (84 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (115 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (95 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (333 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (245 ms)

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
