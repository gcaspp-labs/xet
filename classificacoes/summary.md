# Jornada classificacoes: PASSOU

Commit `7f14c860f0a0e5ce93a3c9269058af102cb22c35`, início 2026-12-17T18:50:53.157Z, duração 8 s.

### Passos

1. ok: Preparar setor com supervisor (447 ms)
2. ok: Supervisor abre Configurações › Classificações e vê a lista vazia (432 ms): `01-lista-vazia.png`
3. ok: Supervisor cadastra com o De-para preenchido pelo nome e edita (1235 ms): `02-de-para-preenchido.png`, `03-lista-com-classificacao.png`
4. ok: Nome repetido é recusado com aviso (324 ms): `04-nome-repetido-recusado.png`
5. ok: Desativar e reativar troca a Situação (502 ms): `05-classificacao-desativada.png`
6. ok: Apagar a nunca usada pede confirmação e apaga (1103 ms): `06-confirmar-apagar.png`
7. ok: Preparar outro setor e classificação pela API (224 ms)
8. ok: Administrador vê todos os setores, filtra por Setor e adiciona escolhendo o setor (2580 ms): `07-admin-todos-os-setores.png`, `08-admin-filtro-setor.png`, `09-admin-adicionou-escolhendo-setor.png`
9. ok: Estado final no banco (124 ms)

### Estado final observado

Classificações gravadas:

```json
[
  {
    "sector_id": 1,
    "name": "Abertura",
    "legacy_classification": "Abertura do Exercício",
    "active": true
  },
  {
    "sector_id": 2,
    "name": "Férias",
    "legacy_classification": "Férias",
    "active": true
  },
  {
    "sector_id": 2,
    "name": "Nova do outro setor",
    "legacy_classification": "Nova do outro setor",
    "active": true
  }
]
```
