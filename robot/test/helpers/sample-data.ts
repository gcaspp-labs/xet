import type { LaunchData } from '../../src/legacy/adapter.js'

/** Lançamento neutro fictício, usado nos testes. Nenhum dado real. */
export const sampleData: LaunchData = {
  protocol: 'XET-2026-000123',
  finishedAt: '2026-12-02T14:30:00-03:00',
  contactName: 'Contato de Teste',
  clientCode: '111',
  sector: 'Setor de Teste',
  user: 'Atendente de Teste',
  system: 'Sistema de Teste',
  classification: 'Abertura do Exercício',
  request: 'Assunto de teste\n\nProtocolo: XET-2026-000123',
  solution: 'Resolução de teste',
}
