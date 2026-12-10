# Jornada instalar-como-app: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:10:20.640Z, duração 3 s.

### Passos

1. ok: Preparar um setor com um atendente (595 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (93 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (139 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (113 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (470 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (196 ms)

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
