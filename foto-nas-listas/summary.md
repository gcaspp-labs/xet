# Jornada foto-nas-listas: PASSOU

Commit `f3eb1e2e7baf0a9d34a51013c012832b43e75164`, início 2026-11-28T23:14:23.595Z, duração 5 s.

### Passos

1. ok: Preparar um setor conectado com uma atendente (579 ms)
2. ok: A foto do contato chega ao chamado criado e fica guardada (340 ms)
3. ok: Fila: a miniatura, as iniciais e o ícone convivem na mesma lista (324 ms): `01-fila-com-foto-iniciais-e-icone.png`
4. ok: Assumir pela Fila leva ao chamado, e a foto aparece em Meus chamados (384 ms): `02-meus-chamados-com-foto.png`
5. ok: Contatos: cada linha mostra a miniatura, as iniciais ou o ícone (721 ms): `03-contatos-com-foto.png`, `04-contatos-com-iniciais.png`, `05-contatos-com-icone.png`
6. ok: Foto trocada no WhatsApp aparece com endereço novo, sem cache velho (1300 ms): `06-contatos-com-a-foto-nova.png`
7. ok: Estado final no banco (267 ms)

### Estado final observado

Arquivos da foto da Maria:

```json
[
  {
    "completa": true,
    "miniatura": true,
    "versao": true
  }
]
```

Contatos: foto guardada e versão:

```json
[
  {
    "name": "5511663599776",
    "completa": false,
    "miniatura": false,
    "versao": false
  },
  {
    "name": "João Sem Foto",
    "completa": false,
    "miniatura": false,
    "versao": false
  },
  {
    "name": "Maria Foto",
    "completa": true,
    "miniatura": true,
    "versao": true
  }
]
```

Arquivos de mídia usados por foto de contato:

```json
[
  {
    "n": 2
  }
]
```
