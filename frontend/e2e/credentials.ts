// Credenciais fixas do ambiente de teste: o administrador é criado pelo global-setup e usado pelos
// specs. Ficam fora de fixtures.ts para o global-setup importar só os dados, sem carregar o test
// estendido (e as fixtures) fora de um arquivo de spec.
export const admin = {
  name: 'Administrador E2E',
  email: 'admin@e2e.test',
  password: 'Senha@E2E1',
}

export const userPassword = 'Senha@Teste1'
