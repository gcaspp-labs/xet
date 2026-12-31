export const protectedPathPrefixes = [
  '/atendimentos',
  '/chamados',
  '/contatos',
  '/orgaos',
  '/dashboard',
  '/modulos',
  '/assuntos',
  '/classificacoes',
  '/conexao',
  '/admin',
]

export function isProtectedPath(pathname: string) {
  return protectedPathPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}
