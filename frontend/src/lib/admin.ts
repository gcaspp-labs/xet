import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Role, User } from '@/lib/auth'
import { type Page, type PageRequest, pageParams } from '@/lib/paging'

export type Sector = {
  id: number
  name: string
  email: string | null
  phone: string | null
  provider: string
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'logged_out'
  lastConnectedAt: string | null
  active: boolean
  legacySector: string | null
}

export type Module = {
  id: number
  sectorId: number
  name: string
  active: boolean
  legacySystem: string | null
  legacySector: string | null
}

export type AdminUser = User & { nickname: string; active: boolean; legacyUser: string | null }

export class ModuleLegacySaveError extends Error {
  readonly module: Module

  constructor(module: Module) {
    super('O módulo foi salvo, mas o de-para com o legado não. Salve de novo para completar.')
    this.name = 'ModuleLegacySaveError'
    this.module = module
  }
}

export type SectorInput = { name: string; email: string; legacySector: string }

export type UserInput = {
  name: string
  nickname: string
  email: string
  role: Role
  sectorId: number | null
  legacyUser: string
}

const sectorsKey = ['sectors']
const usersKey = ['users']
const modulesKey = (sectorId: number) => ['sectors', sectorId, 'modules']

export function useSectors(enabled = true) {
  return useQuery({ queryKey: sectorsKey, queryFn: () => api<Sector[]>('/sectors'), enabled })
}

export function useSaveSector() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: SectorInput & { id?: number }) =>
      id === undefined
        ? api<Sector>('/sectors', { method: 'POST', body })
        : api<Sector>(`/sectors/${id}`, { method: 'PUT', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sectorsKey }),
  })
}

export function useSaveSectorLegacy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, legacySector }: { id: number; legacySector: string }) =>
      api<Sector>(`/sectors/${id}/legacy-sector`, { method: 'PUT', body: { legacySector } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sectorsKey }),
  })
}

export type UserSort = 'name' | 'role' | 'sector' | 'status'

export const userColumns: Record<string, UserSort> = {
  usuario: 'name',
  papel: 'role',
  setor: 'sector',
  situacao: 'status',
}
export const defaultUserColumn = 'usuario'

export function useUsers(query: string, request: PageRequest<UserSort>) {
  return useQuery({
    queryKey: [...usersKey, 'page', query.trim(), request.page, request.sort, request.direction],
    queryFn: () => {
      const search = new URLSearchParams(pageParams(request))
      if (query.trim()) {
        search.set('q', query.trim())
      }
      return api<Page<AdminUser>>(`/users?${search}`)
    },
    placeholderData: keepPreviousData,
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UserInput & { password: string }) =>
      api<AdminUser>('/users', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: UserInput & { id: number; active: boolean }) =>
      api<AdminUser>(`/users/${id}`, { method: 'PUT', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      api<void>(`/users/${id}/password`, { method: 'PUT', body: { password } }),
  })
}

export function useModules(sectorId: number | undefined) {
  return useQuery({
    queryKey: modulesKey(sectorId ?? 0),
    queryFn: () => api<Module[]>(`/sectors/${sectorId}/modules`),
    enabled: sectorId !== undefined,
  })
}

export function useSaveModule(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      name,
      active,
      legacySystem,
      legacySector,
    }: {
      id?: number
      name: string
      active: boolean
      legacySystem?: string
      legacySector?: string
    }) => {
      let saved =
        id === undefined
          ? await api<Module>(`/sectors/${sectorId}/modules`, { method: 'POST', body: { name } })
          : await api<Module>(`/sectors/${sectorId}/modules/${id}`, {
              method: 'PUT',
              body: { name, active },
            })
      try {
        if (legacySystem !== undefined) {
          saved = await api<Module>(`/sectors/${sectorId}/modules/${saved.id}/legacy-system`, {
            method: 'PUT',
            body: { legacySystem },
          })
        }
        if (legacySector !== undefined) {
          saved = await api<Module>(`/sectors/${sectorId}/modules/${saved.id}/legacy-sector`, {
            method: 'PUT',
            body: { legacySector },
          })
        }
      } catch {
        throw new ModuleLegacySaveError(saved)
      }
      return saved
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: modulesKey(sectorId) }),
  })
}

export type Subject = {
  id: number
  sectorId: number
  name: string
  moduleId: number | null
  solutions: { id: number; subjectId: number; body: string }[]
  solutionCount: number
}

const subjectsKey = (sectorId: number) => ['sectors', sectorId, 'subjects']

export type SubjectSort = 'name' | 'module'

export const subjectColumns: Record<string, SubjectSort> = { assunto: 'name', modulo: 'module' }
export const defaultSubjectColumn = 'assunto'

export function useSubjects(
  sectorId: number | undefined,
  filter: { query: string; module: string },
  request: PageRequest<SubjectSort>,
) {
  return useQuery({
    queryKey: [
      ...subjectsKey(sectorId ?? 0),
      'page',
      filter.query.trim(),
      filter.module,
      request.page,
      request.sort,
      request.direction,
    ],
    queryFn: () => {
      const search = new URLSearchParams(pageParams(request))
      if (filter.query.trim()) {
        search.set('q', filter.query.trim())
      }
      if (filter.module !== 'all') {
        search.set('moduleId', filter.module)
      }
      return api<Page<Subject>>(`/sectors/${sectorId}/subjects?${search}`)
    },
    enabled: sectorId !== undefined,
    placeholderData: keepPreviousData,
  })
}

export function useSaveSubject(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name, moduleId }: { id?: number; name: string; moduleId: number }) =>
      id === undefined
        ? api<Subject>(`/sectors/${sectorId}/subjects`, {
            method: 'POST',
            body: { name, moduleId },
          })
        : api<Subject>(`/sectors/${sectorId}/subjects/${id}`, {
            method: 'PUT',
            body: { name, moduleId },
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: subjectsKey(sectorId) }),
  })
}

export function useDeleteSubject(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      api<void>(`/sectors/${sectorId}/subjects/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: subjectsKey(sectorId) }),
  })
}

export type Solution = Subject['solutions'][number]

export function useSaveSolution(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ subjectId, id, body }: { subjectId: number; id?: number; body: string }) =>
      id === undefined
        ? api<Solution>(`/sectors/${sectorId}/subjects/${subjectId}/solutions`, {
            method: 'POST',
            body: { body },
          })
        : api<Solution>(`/sectors/${sectorId}/subjects/${subjectId}/solutions/${id}`, {
            method: 'PUT',
            body: { body },
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: subjectsKey(sectorId) }),
  })
}

export function useDeleteSolution(sectorId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ subjectId, id }: { subjectId: number; id: number }) =>
      api<void>(`/sectors/${sectorId}/subjects/${subjectId}/solutions/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: subjectsKey(sectorId) }),
  })
}
