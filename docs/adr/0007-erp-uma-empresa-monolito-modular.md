# Um ERP de uma empresa só, num monólito modular com banco e migrações únicos

O xet deixa de ser só a central de atendimento e passa a ser o ERP de uma empresa só. Se outra empresa vier a usar o sistema, ela terá outra infraestrutura: não há venda como serviço nem dados de empresas diferentes no mesmo banco. Por isso o sistema **não é multi-tenant** — não existe `tenant_id` nem filtro por empresa nas consultas e permissões; os setores organizam a empresa, não clientes. A separação entre os módulos do ERP é por pasta, garantida pelo lint ([ADR 0002](0002-modular-monolith.md)), e não por serviço.

O banco é um só, com um conjunto de migrações goose global em `backend/db/migrations`, embutido no binário e aplicado por ele ao iniciar. A ordem das migrações é única para todas as features: não há esquema nem versão por feature.

## Consequências

- Complementa a [ADR 0002](0002-modular-monolith.md), que continua valendo para a separação por pasta: dos acoplamentos que ela manteve, o `core/users` que consulta os chamados sai na #538; `sectors` com as colunas do WhatsApp e `audit_logs` com chave para `tickets` continuam, como a tabela de donos de `docs/architecture.md` mostra.
- Módulo do ERP é uma **feature** (`internal/features/<nome>`); "módulo" no banco (`modules`) continua sendo o sistema atendido por um setor.
- Todas as features gravam no mesmo banco, e o dono de cada tabela está em `docs/architecture.md`. O isolamento entre features é de código, conferido pelo teste de importação (#540), não pelo banco.
- Uma migração pode tocar tabelas de mais de uma feature, e todas entram juntas no mesmo deploy.
- Um deploy reinicia o processo inteiro, inclusive as conexões do WhatsApp.
- Atender duas empresas no mesmo banco, ou vender o sistema como SaaS, exige uma decisão nova que revoga esta ADR.
