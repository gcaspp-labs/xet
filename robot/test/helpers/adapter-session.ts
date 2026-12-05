import type { FourRAdapter } from '../../src/legacy/fourr.js'

/**
 * Só para teste: a sessão não faz parte da interface pública do adaptador.
 * O campo é `private` apenas em tempo de compilação, então o teste o lê por
 * dentro sem expor um método de produção usado só aqui.
 */
export function isSessionOpen(adapter: FourRAdapter): boolean {
  return (adapter as unknown as { session: unknown }).session !== undefined
}
