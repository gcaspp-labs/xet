# Jornada documento-recebido-624: PASSOU

Commit `dbbc4e90f122f6823cb86de86c7792848df5f366`, início 2026-12-02T22:13:50.486Z, duração 3 s.

### Passos

1. ok: Preparar setor conectado, atendente e o contato que manda os documentos (418 ms)
2. ok: Contato manda um PDF com legenda, um DOCX e um texto longo (195 ms)
3. ok: A fila mostra o chamado e o atendente assume (308 ms)
4. ok: O PDF mostra Visualizar e Baixar, com o nome e o tamanho (315 ms): `01-pdf-com-as-duas-acoes.png`
5. ok: Clicar em Baixar baixa o arquivo sem sair da conversa (84 ms)
6. ok: O DOCX não abre no navegador: só Baixar, na largura toda (173 ms): `02-docx-so-baixar.png`
7. ok: No celular o cartão do documento ocupa 92% da lista (209 ms): `03-celular-documento.png`
8. ok: Estado final no banco (237 ms)

### Estado final observado

Arquivos recebidos:

```json
[
  {
    "file_name": "contrato-de-prestacao-de-servicos-2026-assinado.pdf",
    "mime_type": "application/pdf",
    "size_bytes": 32
  },
  {
    "file_name": "termo-de-referencia-017-2026.docx",
    "mime_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "size_bytes": 25
  }
]
```

Chamado:

```json
[
  {
    "status": "in_progress",
    "assignee_id": 5
  }
]
```
