import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Role, User } from '@/lib/auth'
import {
  columnFilterTagText,
  type ColumnFilterRules,
  isColumnFilterActive,
  namesOrLoading,
  useColumnFilters,
} from '@/lib/column-filters'
import { commaValues } from '@/lib/filter-helpers'
import { connectionLabels, normalizeSearch, roleLabels } from '@/lib/format'
import {
  type Page,
  type PageRequest,
  pageParams,
  positiveId,
  type SortDirection,
  usePaginationDisabled,
} from '@/lib/paging'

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

export function moduleLabel(module: Pick<Module, 'name' | 'active'>) {
  return `${module.name}${module.active ? '' : ' (desativado)'}`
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

export type SectorSort = 'name' | 'email' | 'phone' | 'connection'
export type SectorColumnKey = 'setor' | 'email' | 'numero' | 'conexao'

export const sectorColumns: Record<string, SectorSort> = {
  setor: 'name',
  email: 'email',
  numero: 'phone',
  conexao: 'connection',
}
export const defaultSectorColumn = 'setor'

export const sectorColumnLabels: Record<SectorColumnKey, string> = {
  setor: 'Setor',
  email: 'E-mail',
  numero: 'Número',
  conexao: 'Conexão',
}

export const sortableSectorColumns: SectorColumnKey[] = ['setor', 'email', 'numero', 'conexao']

export const sectorConnectionStatuses: Sector['connectionStatus'][] = [
  'connected',
  'connecting',
  'disconnected',
  'logged_out',
]

const connectionOrder: Record<Sector['connectionStatus'], number> = {
  connected: 0,
  connecting: 1,
  disconnected: 2,
  logged_out: 3,
}

export type SectorFilterValues = {
  name: string
  email: string
  phone: string
  connections: Sector['connectionStatus'][]
}

export function emptySectorFilterValues(): SectorFilterValues {
  return { name: '', email: '', phone: '', connections: [] }
}

export function cloneSectorFilterValues(values: SectorFilterValues): SectorFilterValues {
  return { ...values, connections: [...values.connections] }
}

const sectorFilterColumns: ColumnFilterRules<SectorColumnKey, SectorFilterValues> = {
  setor: {
    isActive: (values) => values.name.trim() !== '',
    clear: (values) => ({ ...values, name: '' }),
    text: (values) => values.name.trim(),
  },
  email: {
    isActive: (values) => values.email.trim() !== '',
    clear: (values) => ({ ...values, email: '' }),
    text: (values) => values.email.trim(),
  },
  numero: {
    isActive: (values) => values.phone.trim() !== '',
    clear: (values) => ({ ...values, phone: '' }),
    text: (values) => values.phone.trim(),
  },
  conexao: {
    isActive: (values) => values.connections.length > 0,
    clear: (values) => ({ ...values, connections: [] }),
    text: (values) => values.connections.map((status) => connectionLabels[status].label).join(', '),
  },
}

export function isSectorFilterActive(column: SectorColumnKey, values: SectorFilterValues) {
  return isColumnFilterActive(sectorFilterColumns, column, values)
}

export function sectorFilterTagText(column: SectorColumnKey, values: SectorFilterValues) {
  return columnFilterTagText(sectorFilterColumns, column, values, undefined)
}

function sectorValuesFromUrl(params: URLSearchParams): SectorFilterValues {
  const requestedConnections = commaValues(params, 'conexao')
  return {
    name: params.get('nome') ?? '',
    email: params.get('email') ?? '',
    phone: params.get('numero') ?? '',
    connections: sectorConnectionStatuses.filter((status) => requestedConnections.includes(status)),
  }
}

function sectorValuesToUrl(values: SectorFilterValues): Record<string, string | null> {
  return {
    nome: values.name.trim() || null,
    email: values.email.trim() || null,
    numero: values.phone.trim() || null,
    conexao: values.connections.length > 0 ? values.connections.join(',') : null,
  }
}

export function useSectorsFilter() {
  return useColumnFilters<SectorColumnKey, SectorFilterValues>({
    rules: sectorFilterColumns,
    read: sectorValuesFromUrl,
    write: sectorValuesToUrl,
    paginated: false,
  })
}

export type SectorsFilter = ReturnType<typeof useSectorsFilter>

export function filterAndSortSectors(
  sectors: Sector[],
  query: string,
  filter: SectorFilterValues,
  sort: SectorSort,
  direction: SortDirection,
): Sector[] {
  const name = normalizeSearch(filter.name.trim())
  const email = normalizeSearch(filter.email.trim())
  const phoneQuery = filter.phone.trim()
  const phoneDigits = phoneQuery.replace(/\D/g, '')
  const search = normalizeSearch(query.trim())
  const searchDigits = query.replace(/\D/g, '')
  const filtered = sectors.filter((sector) => {
    if (name !== '' && !normalizeSearch(sector.name).includes(name)) {
      return false
    }
    if (email !== '' && !normalizeSearch(sector.email ?? '').includes(email)) {
      return false
    }
    if (phoneQuery !== '' && (phoneDigits === '' || !(sector.phone ?? '').includes(phoneDigits))) {
      return false
    }
    if (filter.connections.length > 0 && !filter.connections.includes(sector.connectionStatus)) {
      return false
    }
    if (search !== '') {
      const matchesText =
        normalizeSearch(sector.name).includes(search) ||
        normalizeSearch(sector.email ?? '').includes(search)
      const matchesPhone = searchDigits !== '' && (sector.phone ?? '').includes(searchDigits)
      if (!matchesText && !matchesPhone) {
        return false
      }
    }
    return true
  })
  const sign = direction === 'desc' ? -1 : 1
  const compareText = (a: string, b: string) =>
    normalizeSearch(a).localeCompare(normalizeSearch(b), 'pt-BR')
  const isEmpty = (value: string | null): value is null | '' => value === null || value === ''
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'email' || sort === 'phone') {
      const aValue = sort === 'email' ? a.email : a.phone
      const bValue = sort === 'email' ? b.email : b.phone
      if (isEmpty(aValue) && isEmpty(bValue)) {
        return compareText(a.name, b.name)
      }
      if (isEmpty(aValue)) {
        return 1
      }
      if (isEmpty(bValue)) {
        return -1
      }
      const result = compareText(aValue, bValue)
      return result !== 0 ? result * sign : compareText(a.name, b.name)
    }
    const result =
      sort === 'name'
        ? compareText(a.name, b.name)
        : connectionOrder[a.connectionStatus] - connectionOrder[b.connectionStatus]
    return result !== 0 ? result * sign : compareText(a.name, b.name)
  })
  return sorted
}

export type UserSort = 'name' | 'role' | 'sector' | 'status'
export type UserColumnKey = 'usuario' | 'papel' | 'setor' | 'situacao'

export const userColumns: Record<string, UserSort> = {
  usuario: 'name',
  papel: 'role',
  setor: 'sector',
  situacao: 'status',
}
export const defaultUserColumn = 'usuario'

export const userColumnLabels: Record<UserColumnKey, string> = {
  usuario: 'Usuário',
  papel: 'Papel',
  setor: 'Setor',
  situacao: 'Situação',
}

export const sortableUserColumns: UserColumnKey[] = ['usuario', 'papel', 'setor', 'situacao']

export type UserStatus = 'active' | 'inactive'
export const userStatusLabels: Record<UserStatus, string> = {
  active: 'Ativo',
  inactive: 'Inativo',
}
export const userStatuses: UserStatus[] = ['active', 'inactive']
export const userRoles: Role[] = ['agent', 'supervisor', 'admin']

export type UserFilterValues = {
  name: string
  roles: Role[]
  sectors: string[]
  statuses: UserStatus[]
}

export type UserFilterLookups = {
  sectors: Sector[]
  ready: boolean
}

export function useUserFilterLookups(_values: UserFilterValues): UserFilterLookups {
  const { data: sectors, isPending } = useSectors()
  return { sectors: sectors ?? [], ready: !isPending }
}

export function emptyUserFilterValues(): UserFilterValues {
  return { name: '', roles: [], sectors: [], statuses: [] }
}

export function cloneUserFilterValues(values: UserFilterValues): UserFilterValues {
  return {
    ...values,
    roles: [...values.roles],
    sectors: [...values.sectors],
    statuses: [...values.statuses],
  }
}

const sectorFilterLabel = (sector: string, lookups: UserFilterLookups) =>
  sector === 'none'
    ? 'Todos'
    : (lookups.sectors.find((item) => String(item.id) === sector)?.name ?? `#${sector}`)

const userFilterColumns: ColumnFilterRules<UserColumnKey, UserFilterValues, UserFilterLookups> = {
  usuario: {
    isActive: (values) => values.name.trim() !== '',
    clear: (values) => ({ ...values, name: '' }),
    text: (values) => values.name.trim(),
  },
  papel: {
    isActive: (values) => values.roles.length > 0,
    clear: (values) => ({ ...values, roles: [] }),
    text: (values) => values.roles.map((role) => roleLabels[role]).join(', '),
  },
  setor: {
    isActive: (values) => values.sectors.length > 0,
    clear: (values) => ({ ...values, sectors: [] }),
    text: (values, lookups) =>
      namesOrLoading(
        values.sectors,
        lookups.ready || values.sectors.every((sector) => sector === 'none'),
        (sector) => sectorFilterLabel(sector, lookups),
      ),
  },
  situacao: {
    isActive: (values) => values.statuses.length > 0,
    clear: (values) => ({ ...values, statuses: [] }),
    text: (values) => values.statuses.map((status) => userStatusLabels[status]).join(', '),
  },
}

export function isUserFilterActive(column: UserColumnKey, values: UserFilterValues) {
  return isColumnFilterActive(userFilterColumns, column, values)
}

export function userFilterTagText(
  column: UserColumnKey,
  values: UserFilterValues,
  lookups: UserFilterLookups,
) {
  return columnFilterTagText(userFilterColumns, column, values, lookups)
}

function userValuesFromUrl(params: URLSearchParams): UserFilterValues {
  const requestedRoles = commaValues(params, 'papel')
  const requestedStatuses = commaValues(params, 'situacao')
  const sectors = [
    ...new Set(
      commaValues(params, 'setor')
        .map((value) =>
          value === 'none'
            ? 'none'
            : positiveId(value) !== undefined
              ? String(positiveId(value))
              : null,
        )
        .filter((value): value is string => value !== null),
    ),
  ]
  return {
    name: params.get('nome') ?? '',
    roles: userRoles.filter((role) => requestedRoles.includes(role)),
    sectors,
    statuses: userStatuses.filter((status) => requestedStatuses.includes(status)),
  }
}

function userValuesToUrl(values: UserFilterValues): Record<string, string | null> {
  return {
    nome: values.name.trim() || null,
    papel: values.roles.length > 0 ? values.roles.join(',') : null,
    setor: values.sectors.length > 0 ? values.sectors.join(',') : null,
    situacao: values.statuses.length > 0 ? values.statuses.join(',') : null,
  }
}

export function useUsersFilter() {
  return useColumnFilters<UserColumnKey, UserFilterValues, UserFilterLookups>({
    rules: userFilterColumns,
    read: userValuesFromUrl,
    write: userValuesToUrl,
  })
}

export type UsersFilter = ReturnType<typeof useUsersFilter>

export function useUsers(
  query: string,
  filter: UserFilterValues = emptyUserFilterValues(),
  request: PageRequest<UserSort> = { page: 1, sort: 'name', direction: 'asc' },
  scopeQuery = query,
) {
  const name = filter.name.trim()
  const result = useQuery({
    queryKey: [
      ...usersKey,
      'page',
      query.trim(),
      name,
      filter.roles.join(','),
      filter.sectors.join(','),
      filter.statuses.join(','),
      request.page,
      request.sort,
      request.direction,
      request.pageSize,
    ],
    queryFn: () => {
      const search = new URLSearchParams(pageParams(request))
      if (query.trim()) {
        search.set('q', query.trim())
      }
      if (name !== '') {
        search.set('name', name)
      }
      for (const role of filter.roles) {
        search.append('role', role)
      }
      for (const sector of filter.sectors) {
        search.append('sectorId', sector)
      }
      for (const status of filter.statuses) {
        search.append('status', status)
      }
      return api<Page<AdminUser>>(`/users?${search}`)
    },
    placeholderData: keepPreviousData,
  })
  const scopeFor = (queryText: string) =>
    JSON.stringify([
      queryText.trim(),
      name,
      filter.roles.join(','),
      filter.sectors.join(','),
      filter.statuses.join(','),
      request.sort,
      request.direction,
      request.pageSize ?? null,
    ])
  return {
    ...result,
    paginationDisabled: usePaginationDisabled(result, scopeFor(query), scopeFor(scopeQuery)),
  }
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

export type ModuleSort = 'name' | 'status'
export type ModuleColumnKey = 'modulo' | 'situacao'

export const moduleColumns: Record<string, ModuleSort> = {
  modulo: 'name',
  situacao: 'status',
}
export const defaultModuleColumn = 'modulo'

export const moduleColumnLabels: Record<ModuleColumnKey, string> = {
  modulo: 'Módulo',
  situacao: 'Situação',
}

export const sortableModuleColumns: ModuleColumnKey[] = ['modulo', 'situacao']

export type ModuleStatus = 'active' | 'inactive'
export const moduleStatusLabels: Record<ModuleStatus, string> = {
  active: 'Ativo',
  inactive: 'Inativo',
}
export const moduleStatuses: ModuleStatus[] = ['active', 'inactive']

export type ModuleFilterValues = {
  name: string
  statuses: ModuleStatus[]
}

export function emptyModuleFilterValues(): ModuleFilterValues {
  return { name: '', statuses: [] }
}

export function cloneModuleFilterValues(values: ModuleFilterValues): ModuleFilterValues {
  return { ...values, statuses: [...values.statuses] }
}

const moduleFilterColumns: ColumnFilterRules<ModuleColumnKey, ModuleFilterValues> = {
  modulo: {
    isActive: (values) => values.name.trim() !== '',
    clear: (values) => ({ ...values, name: '' }),
    text: (values) => values.name.trim(),
  },
  situacao: {
    isActive: (values) => values.statuses.length > 0,
    clear: (values) => ({ ...values, statuses: [] }),
    text: (values) => values.statuses.map((status) => moduleStatusLabels[status]).join(', '),
  },
}

export function isModuleFilterActive(column: ModuleColumnKey, values: ModuleFilterValues) {
  return isColumnFilterActive(moduleFilterColumns, column, values)
}

export function moduleFilterTagText(column: ModuleColumnKey, values: ModuleFilterValues) {
  return columnFilterTagText(moduleFilterColumns, column, values, undefined)
}

function moduleValuesFromUrl(params: URLSearchParams): ModuleFilterValues {
  const requestedStatuses = commaValues(params, 'situacao')
  return {
    name: params.get('nome') ?? '',
    statuses: moduleStatuses.filter((status) => requestedStatuses.includes(status)),
  }
}

function moduleValuesToUrl(values: ModuleFilterValues): Record<string, string | null> {
  return {
    nome: values.name.trim() || null,
    situacao: values.statuses.length > 0 ? values.statuses.join(',') : null,
  }
}

export function useModulesFilter() {
  return useColumnFilters<ModuleColumnKey, ModuleFilterValues>({
    rules: moduleFilterColumns,
    read: moduleValuesFromUrl,
    write: moduleValuesToUrl,
    paginated: false,
  })
}

export type ModulesFilter = ReturnType<typeof useModulesFilter>

export function filterAndSortModules(
  modules: Module[],
  query: string,
  filter: ModuleFilterValues,
  sort: ModuleSort,
  direction: SortDirection,
): Module[] {
  const name = normalizeSearch(filter.name.trim())
  const search = normalizeSearch(query.trim())
  const filtered = modules.filter((module) => {
    if (name !== '' && !normalizeSearch(module.name).includes(name)) {
      return false
    }
    if (filter.statuses.length > 0) {
      const status: ModuleStatus = module.active ? 'active' : 'inactive'
      if (!filter.statuses.includes(status)) {
        return false
      }
    }
    if (search !== '') {
      const legacy = normalizeSearch(`${module.legacySystem ?? ''} ${module.legacySector ?? ''}`)
      if (!legacy.includes(search)) {
        return false
      }
    }
    return true
  })
  const sign = direction === 'desc' ? -1 : 1
  const compareText = (a: string, b: string) =>
    normalizeSearch(a).localeCompare(normalizeSearch(b), 'pt-BR')
  return [...filtered].sort((a, b) => {
    const result =
      sort === 'name' ? compareText(a.name, b.name) : Number(!a.active) - Number(!b.active)
    return result !== 0 ? result * sign : compareText(a.name, b.name)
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
export type SubjectColumnKey = 'assunto' | 'modulo'

export const subjectColumns: Record<string, SubjectSort> = { assunto: 'name', modulo: 'module' }
export const defaultSubjectColumn = 'assunto'

export const subjectColumnLabels: Record<SubjectColumnKey, string> = {
  assunto: 'Assunto',
  modulo: 'Módulo',
}

export const sortableSubjectColumns: SubjectColumnKey[] = ['assunto', 'modulo']

export type SubjectFilterValues = {
  name: string
  modules: string[]
}

export type SubjectFilterLookups = {
  modules: Module[]
  ready: boolean
}

export function emptySubjectFilterValues(): SubjectFilterValues {
  return { name: '', modules: [] }
}

export function cloneSubjectFilterValues(values: SubjectFilterValues): SubjectFilterValues {
  return { ...values, modules: [...values.modules] }
}

const subjectModuleLabel = (value: string, lookups: SubjectFilterLookups) => {
  if (value === 'none') {
    return 'Sem módulo'
  }
  const module = lookups.modules.find((item) => String(item.id) === value)
  return module ? moduleLabel(module) : ''
}

const subjectFilterColumns: ColumnFilterRules<
  SubjectColumnKey,
  SubjectFilterValues,
  SubjectFilterLookups
> = {
  assunto: {
    isActive: (values) => values.name.trim() !== '',
    clear: (values) => ({ ...values, name: '' }),
    text: (values) => values.name.trim(),
  },
  modulo: {
    isActive: (values) => values.modules.length > 0,
    clear: (values) => ({ ...values, modules: [] }),
    text: (values, lookups) =>
      namesOrLoading(
        values.modules,
        lookups.ready || values.modules.every((value) => value === 'none'),
        (value) => subjectModuleLabel(value, lookups),
      ),
  },
}

export function isSubjectFilterActive(column: SubjectColumnKey, values: SubjectFilterValues) {
  return isColumnFilterActive(subjectFilterColumns, column, values)
}

export function subjectFilterTagText(
  column: SubjectColumnKey,
  values: SubjectFilterValues,
  lookups: SubjectFilterLookups,
) {
  return columnFilterTagText(subjectFilterColumns, column, values, lookups)
}

function subjectValuesFromUrl(params: URLSearchParams): SubjectFilterValues {
  const modules = [
    ...new Set(
      commaValues(params, 'modulo')
        .map((value) => {
          if (value === 'none') {
            return 'none'
          }
          const id = positiveId(value)
          return id !== undefined ? String(id) : null
        })
        .filter((value): value is string => value !== null),
    ),
  ]
  return {
    name: params.get('assunto') ?? '',
    modules,
  }
}

function subjectValuesToUrl(values: SubjectFilterValues): Record<string, string | null> {
  return {
    assunto: values.name.trim() || null,
    modulo: values.modules.length > 0 ? values.modules.join(',') : null,
  }
}

export function useSubjectsFilter() {
  return useColumnFilters<SubjectColumnKey, SubjectFilterValues, SubjectFilterLookups>({
    rules: subjectFilterColumns,
    read: subjectValuesFromUrl,
    write: subjectValuesToUrl,
  })
}

export type SubjectsFilter = ReturnType<typeof useSubjectsFilter>

export function useSubjects(
  sectorId: number | undefined,
  filter: { query: string; scopeQuery?: string } & SubjectFilterValues,
  request: PageRequest<SubjectSort>,
) {
  const name = filter.name.trim()
  const result = useQuery({
    queryKey: [
      ...subjectsKey(sectorId ?? 0),
      'page',
      filter.query.trim(),
      name,
      filter.modules.join(','),
      request.page,
      request.sort,
      request.direction,
      request.pageSize,
    ],
    queryFn: () => {
      const search = new URLSearchParams(pageParams(request))
      if (filter.query.trim()) {
        search.set('q', filter.query.trim())
      }
      if (name !== '') {
        search.set('name', name)
      }
      for (const module of filter.modules) {
        search.append('moduleId', module)
      }
      return api<Page<Subject>>(`/sectors/${sectorId}/subjects?${search}`)
    },
    enabled: sectorId !== undefined,
    placeholderData: keepPreviousData,
  })
  const scopeFor = (queryText: string) =>
    JSON.stringify([
      sectorId ?? null,
      queryText.trim(),
      name,
      filter.modules.join(','),
      request.sort,
      request.direction,
      request.pageSize ?? null,
    ])
  return {
    ...result,
    paginationDisabled: usePaginationDisabled(
      result,
      scopeFor(filter.query),
      scopeFor(filter.scopeQuery ?? filter.query),
    ),
  }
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

export type Classification = {
  id: number
  sectorId: number
  sectorName: string
  name: string
  legacyClassification: string | null
  active: boolean
}

const classificationsKey = ['classifications']

export type ClassificationSort = 'name' | 'legacy' | 'active' | 'sector'
export type ClassificationColumnKey = 'nome' | 'depara' | 'situacao' | 'setor'

export const classificationColumns: Record<ClassificationColumnKey, ClassificationSort> = {
  nome: 'name',
  depara: 'legacy',
  situacao: 'active',
  setor: 'sector',
}
export const defaultClassificationColumn = 'nome'

export const classificationColumnLabels: Record<ClassificationColumnKey, string> = {
  nome: 'Nome',
  depara: 'De-para no 4R',
  situacao: 'Situação',
  setor: 'Setor',
}

export const sortableClassificationColumns: ClassificationColumnKey[] = [
  'nome',
  'depara',
  'situacao',
  'setor',
]

export type ClassificationStatus = 'active' | 'inactive'
export const classificationStatusLabels: Record<ClassificationStatus, string> = {
  active: 'Ativa',
  inactive: 'Desativada',
}
export const classificationStatuses: ClassificationStatus[] = ['active', 'inactive']

export type ClassificationFilterValues = {
  name: string
  legacy: string
  statuses: ClassificationStatus[]
  sectors: string[]
}

export type ClassificationFilterLookups = {
  sectors: Sector[]
  ready: boolean
}

export function useClassificationFilterLookups(
  _values: ClassificationFilterValues,
): ClassificationFilterLookups {
  const { data: sectors, isPending } = useSectors()
  return { sectors: sectors ?? [], ready: !isPending }
}

export function emptyClassificationFilterValues(): ClassificationFilterValues {
  return { name: '', legacy: '', statuses: [], sectors: [] }
}

export function cloneClassificationFilterValues(
  values: ClassificationFilterValues,
): ClassificationFilterValues {
  return {
    ...values,
    statuses: [...values.statuses],
    sectors: [...values.sectors],
  }
}

const classificationSectorLabel = (sector: string, lookups: ClassificationFilterLookups) =>
  lookups.sectors.find((item) => String(item.id) === sector)?.name ?? `#${sector}`

const classificationFilterColumns: ColumnFilterRules<
  ClassificationColumnKey,
  ClassificationFilterValues,
  ClassificationFilterLookups
> = {
  nome: {
    isActive: (values) => values.name.trim() !== '',
    clear: (values) => ({ ...values, name: '' }),
    text: (values) => values.name.trim(),
  },
  depara: {
    isActive: (values) => values.legacy.trim() !== '',
    clear: (values) => ({ ...values, legacy: '' }),
    text: (values) => values.legacy.trim(),
  },
  situacao: {
    isActive: (values) => values.statuses.length > 0,
    clear: (values) => ({ ...values, statuses: [] }),
    text: (values) =>
      values.statuses.map((status) => classificationStatusLabels[status]).join(', '),
  },
  setor: {
    isActive: (values) => values.sectors.length > 0,
    clear: (values) => ({ ...values, sectors: [] }),
    text: (values, lookups) =>
      namesOrLoading(values.sectors, lookups.ready, (sector) =>
        classificationSectorLabel(sector, lookups),
      ),
  },
}

export function isClassificationFilterActive(
  column: ClassificationColumnKey,
  values: ClassificationFilterValues,
) {
  return isColumnFilterActive(classificationFilterColumns, column, values)
}

export function classificationFilterTagText(
  column: ClassificationColumnKey,
  values: ClassificationFilterValues,
  lookups: ClassificationFilterLookups,
) {
  return columnFilterTagText(classificationFilterColumns, column, values, lookups)
}

function classificationValuesFromUrl(params: URLSearchParams): ClassificationFilterValues {
  const requestedStatuses = commaValues(params, 'situacao')
  const sectors = [
    ...new Set(
      commaValues(params, 'setor')
        .map((value) => {
          const id = positiveId(value)
          return id !== undefined ? String(id) : null
        })
        .filter((value): value is string => value !== null),
    ),
  ]
  return {
    name: params.get('nome') ?? '',
    legacy: params.get('depara') ?? '',
    statuses: classificationStatuses.filter((status) => requestedStatuses.includes(status)),
    sectors,
  }
}

function classificationValuesToUrl(
  values: ClassificationFilterValues,
): Record<string, string | null> {
  return {
    nome: values.name.trim() || null,
    depara: values.legacy.trim() || null,
    situacao: values.statuses.length > 0 ? values.statuses.join(',') : null,
    setor: values.sectors.length > 0 ? values.sectors.join(',') : null,
  }
}

export function useClassificationsFilter() {
  return useColumnFilters<
    ClassificationColumnKey,
    ClassificationFilterValues,
    ClassificationFilterLookups
  >({
    rules: classificationFilterColumns,
    read: classificationValuesFromUrl,
    write: classificationValuesToUrl,
  })
}

export type ClassificationsFilter = ReturnType<typeof useClassificationsFilter>

export function useClassifications(
  filter: { query: string; scopeQuery?: string } & ClassificationFilterValues,
  request: PageRequest<ClassificationSort>,
) {
  const name = filter.name.trim()
  const legacy = filter.legacy.trim()
  const result = useQuery({
    queryKey: [
      ...classificationsKey,
      'page',
      filter.query.trim(),
      name,
      legacy,
      filter.statuses.join(','),
      filter.sectors.join(','),
      request.page,
      request.sort,
      request.direction,
      request.pageSize,
    ],
    queryFn: () => {
      const search = new URLSearchParams(pageParams(request))
      if (filter.query.trim()) {
        search.set('q', filter.query.trim())
      }
      if (name !== '') {
        search.set('name', name)
      }
      if (legacy !== '') {
        search.set('legacyClassification', legacy)
      }
      for (const status of filter.statuses) {
        search.append('status', status)
      }
      for (const sector of filter.sectors) {
        search.append('sectorId', sector)
      }
      return api<Page<Classification>>(`/classifications?${search}`)
    },
    placeholderData: keepPreviousData,
  })
  const scopeFor = (queryText: string) =>
    JSON.stringify([
      queryText.trim(),
      name,
      legacy,
      filter.statuses.join(','),
      filter.sectors.join(','),
      request.sort,
      request.direction,
      request.pageSize ?? null,
    ])
  return {
    ...result,
    paginationDisabled: usePaginationDisabled(
      result,
      scopeFor(filter.query),
      scopeFor(filter.scopeQuery ?? filter.query),
    ),
  }
}

export type ClassificationInput = {
  id?: number
  sectorId?: number
  name: string
  legacyClassification: string
}

export function useSaveClassification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, sectorId, name, legacyClassification }: ClassificationInput) =>
      id === undefined
        ? api<Classification>('/classifications', {
            method: 'POST',
            body: { sectorId, name, legacyClassification },
          })
        : api<Classification>(`/classifications/${id}`, {
            method: 'PUT',
            body: { name, legacyClassification },
          }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: classificationsKey }),
  })
}

export function useSetClassificationActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      api<Classification>(`/classifications/${id}/active`, {
        method: 'PUT',
        body: { active },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: classificationsKey }),
  })
}

export function useDeleteClassification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/classifications/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: classificationsKey }),
  })
}
