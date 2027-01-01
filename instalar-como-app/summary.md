# Jornada instalar-como-app: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:47:43.514Z, duração 1 s.

### Passos

1. ok: Preparar um setor com um atendente (367 ms)
2. ok: A página liga o manifest com as credenciais do Access e o ícone do iPhone (59 ms): `01-links-do-app.png`
3. ok: O navegador recebe o manifest e os ícones com o nome e as cores do sistema (70 ms): `02-manifest-e-icones.png`
4. ok: O service worker registra e passa a controlar a página (55 ms): `03-service-worker-ativo.png`
5. ok: Recarregar com o service worker ativo mostra o sistema de novo (186 ms): `04-recarregado-com-service-worker.png`
6. ok: Estado final: nada guardado no aparelho e nenhum chamado mexido (95 ms)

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
