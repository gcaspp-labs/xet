// Credenciais fixas do ambiente de teste: o administrador é criado pelo global-setup e usado pelos
// specs. Ficam fora de fixtures.ts porque a configuração do Playwright importa este módulo pelo
// global-setup, e um módulo importado pela configuração não pode registrar hooks.
export const admin = {
  name: 'Administrador E2E',
  email: 'admin@e2e.test',
  password: 'Senha@E2E1',
}

export const userPassword = 'Senha@Teste1'
