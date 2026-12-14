import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useId, useEffect, useRef, useState } from 'react'
import type { Module } from '@/lib/admin'
import { api } from '@/lib/api'
import { useCurrentUser } from '@/lib/auth'
import {
  normalizePhone,
  normalizeSearch,
  organizationLabel,
  organizationNameFromLabel,
} from '@/lib/format'
import { type Page, type PageRequest, pageParams, useQueryState } from '@/lib/paging'

export type MunicipalityRef = { id: number; name: string }

export type Municipality = MunicipalityRef & { audespCode: string }

export type Organization = {
  id: number
  name: string
  cnpj: string | null
  municipality: MunicipalityRef
  legacyCode: string | null
}

export type Contact = {
  id: number
  name: string
  phone: string | null
  registered: boolean
  photoVersion: string | null
  organization: Organization | null
  sectors: { id: number; name: string }[]
  modules: ContactModule[]
}

export type ContactModule = { id: number; sectorId: number; name: string }

export type CnpjSuggestion = { name: string; municipality: MunicipalityRef | null }

export type OrganizationInput = {
  name: string
  cnpj: string
  municipalityId: number
  legacyCode: string
}

export type ContactInput = {
  name: string
  phone: string
  organizationId: number
  sectorIds: number[]
  moduleIds: number[]
}

export type ContactFilter = {
  sectorId?: number
  moduleId?: number
  municipalityId?: number
  organizationId?: number
}

const organizationsKey = ['organizations']
export const contactsKey = ['contacts']

function searchPath(
  path: string,
  query: string,
  filters: Record<string, number | undefined>,
  extra: Record<string, string> = {},
) {
  const params = new URLSearchParams(extra)
  if (query.trim() !== '') {
    params.set('q', query.trim())
  }
  for (const [name, value] of Object.entries(filters)) {
    if (value !== undefined) {
      params.set(name, String(value))
    }
  }
  const search = params.toString()
  return search === '' ? path : `${path}?${search}`
}

export function useMunicipalities(enabled: boolean) {
  return useQuery({
    queryKey: ['municipalities'],
    queryFn: () => api<Municipality[]>('/municipalities'),
    enabled,
    staleTime: Infinity,
  })
}

export function useOrganizationMunicipalities() {
  return useQuery({
    queryKey: [...organizationsKey, 'municipalities'],
    queryFn: () => api<MunicipalityRef[]>('/organizations/municipalities'),
  })
}

export type OrganizationSort = 'name' | 'municipality' | 'cnpj'
export const organizationColumns: Record<string, OrganizationSort> = {
  nome: 'name',
  municipio: 'municipality',
  cnpj: 'cnpj',
}
export const defaultOrganizationColumn = 'nome'

export type OrganizationColumnKey = 'nome' | 'municipio' | 'cnpj'

export const organizationColumnLabels: Record<OrganizationColumnKey, string> = {
  nome: 'Órgão',
  municipio: 'Município',
  cnpj: 'CNPJ',
}

export type OrganizationFilterValues = {
  name: string
  cnpj: string
  municipalityIds: number[]
}

export type OrganizationFilterLookups = {
  municipalities: MunicipalityRef[]
  ready: boolean
}

export function useOrganizationFilterLookups(
  _values: OrganizationFilterValues,
): OrganizationFilterLookups {
  const { data: municipalities, isPending } = useOrganizationMunicipalities()
  return { municipalities: municipalities ?? [], ready: !isPending }
}

export function emptyOrganizationFilterValues(): OrganizationFilterValues {
  return { name: '', cnpj: '', municipalityIds: [] }
}

export function cloneOrganizationFilterValues(
  values: OrganizationFilterValues,
): OrganizationFilterValues {
  return { ...values, municipalityIds: [...values.municipalityIds] }
}

export const sortableOrganizationColumns: OrganizationColumnKey[] = ['nome', 'municipio', 'cnpj']

const organizationFilterColumns: Record<
  OrganizationColumnKey,
  {
    isActive: (values: OrganizationFilterValues) => boolean
    clear: (values: OrganizationFilterValues) => OrganizationFilterValues
    text: (values: OrganizationFilterValues, lookups: OrganizationFilterLookups) => string
  }
> = {
  nome: {
    isActive: (values) => values.name.trim() !== '',
    clear: (values) => ({ ...values, name: '' }),
    text: (values) => values.name.trim(),
  },
  cnpj: {
    isActive: (values) => values.cnpj.trim() !== '',
    clear: (values) => ({ ...values, cnpj: '' }),
    text: (values) => values.cnpj.trim(),
  },
  municipio: {
    isActive: (values) => values.municipalityIds.length > 0,
    clear: (values) => ({ ...values, municipalityIds: [] }),
    text: (values, lookups) =>
      lookups.ready
        ? values.municipalityIds
            .map((id) => lookups.municipalities.find((item) => item.id === id)?.name ?? `#${id}`)
            .join(', ')
        : '',
  },
}

export function isOrganizationFilterActive(
  column: OrganizationColumnKey,
  values: OrganizationFilterValues,
) {
  return organizationFilterColumns[column].isActive(values)
}

export function organizationFilterTagText(
  column: OrganizationColumnKey,
  values: OrganizationFilterValues,
  lookups: OrganizationFilterLookups,
) {
  return organizationFilterColumns[column].text(values, lookups)
}

function commaIds(params: URLSearchParams, name: string) {
  const ids = params
    .getAll(name)
    .flatMap((value) => value.split(','))
    .map((value) => idParam(value.trim()))
    .filter((id): id is number => id !== undefined)
  return [...new Set(ids)]
}

export function useOrganizationsFilter() {
  const { params, update } = useQueryState()
  const values: OrganizationFilterValues = {
    name: params.get('nome') ?? '',
    cnpj: params.get('cnpj') ?? '',
    municipalityIds: commaIds(params, 'municipio'),
  }
  const query = params.get('busca') ?? ''
  const writeFilters = (
    next: OrganizationFilterValues,
    replace = false,
    extra: Record<string, string | null> = {},
  ) => {
    update(
      {
        nome: next.name.trim() || null,
        cnpj: next.cnpj.trim() || null,
        municipio: next.municipalityIds.length > 0 ? next.municipalityIds.join(',') : null,
        ...extra,
        pagina: null,
      },
      replace,
    )
  }
  return {
    values,
    query,
    setQuery: (value: string) => update({ busca: value === '' ? null : value, pagina: null }, true),
    applyValues: (next: OrganizationFilterValues, extra?: Record<string, string | null>) =>
      writeFilters(next, false, extra),
    applyColumn: (_column: OrganizationColumnKey, next: OrganizationFilterValues) =>
      writeFilters(next),
    clearFilter: (column: OrganizationColumnKey) =>
      writeFilters(organizationFilterColumns[column].clear(values)),
    clearAll: () =>
      update({
        busca: null,
        nome: null,
        cnpj: null,
        municipio: null,
        pagina: null,
      }),
  }
}

export type OrganizationsFilter = ReturnType<typeof useOrganizationsFilter>

export function useOrganizations(
  query: string,
  filter: OrganizationFilterValues = emptyOrganizationFilterValues(),
  request: PageRequest<OrganizationSort> = { page: 1, sort: 'name', direction: 'asc' },
) {
  const name = filter.name.trim()
  const cnpj = filter.cnpj.trim()
  const municipalityIds = filter.municipalityIds
  return useQuery({
    queryKey: [
      ...organizationsKey,
      query.trim(),
      name,
      cnpj,
      municipalityIds.join(','),
      request.page,
      request.sort,
      request.direction,
      request.pageSize,
    ],
    queryFn: () => {
      const params = new URLSearchParams(pageParams(request))
      if (query.trim() !== '') {
        params.set('q', query.trim())
      }
      if (name !== '') {
        params.set('name', name)
      }
      if (cnpj !== '') {
        params.set('cnpj', cnpj)
      }
      for (const id of municipalityIds) {
        params.append('municipalityId', String(id))
      }
      return api<Page<Organization>>(`/organizations?${params.toString()}`)
    },
    placeholderData: keepPreviousData,
  })
}

export function useOrganizationOptions(query: string, municipalityId?: number) {
  const picker = useId()
  return useInfiniteQuery({
    queryKey: [...organizationsKey, 'options', picker, query.trim(), municipalityId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<Page<Organization>>(
        searchPath(
          '/organizations',
          query,
          { municipalityId },
          pageParams({
            page: pageParam,
            sort: 'name',
            direction: 'asc',
          }),
        ),
      ),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((total, page) => total + page.items.length, 0)
      return loaded < last.total && last.items.length > 0 ? last.page + 1 : undefined
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
  })
}

export function useOrganization(id: number | undefined) {
  return useQuery({
    queryKey: [...organizationsKey, 'detail', id],
    queryFn: () => api<Organization>(`/organizations/${id}`),
    enabled: id !== undefined,
  })
}

export function useLookupCnpj() {
  return useMutation({
    mutationFn: (cnpj: string) => api<CnpjSuggestion>(`/cnpj/${cnpj}`),
  })
}

export function useSaveOrganization() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: OrganizationInput & { id?: number }) =>
      id === undefined
        ? api<Organization>('/organizations', { method: 'POST', body })
        : api<Organization>(`/organizations/${id}`, { method: 'PUT', body }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: organizationsKey }),
        queryClient.invalidateQueries({ queryKey: contactsKey }),
      ]),
  })
}

export type ContactFilterState = {
  ownSector: number | undefined
  sector: string
  module: string
  municipality: MunicipalityRef | null
  organization: Organization | null
  filter: ContactFilter
  setSector: (value: string) => void
  setModule: (value: string) => void
  setMunicipality: (value: MunicipalityRef | null) => void
  setOrganization: (value: Organization | null) => void
}

export type ContactSort = 'name' | 'organization'
export const contactColumns: Record<string, ContactSort> = { nome: 'name', orgao: 'organization' }
export const defaultContactColumn = 'nome'

export function useContacts(
  query: string,
  filter: ContactFilter = {},
  request: PageRequest<ContactSort> = { page: 1, sort: 'name', direction: 'asc' },
) {
  return useQuery({
    queryKey: [
      ...contactsKey,
      query.trim(),
      filter.sectorId,
      filter.moduleId,
      filter.municipalityId,
      filter.organizationId,
      request.page,
      request.sort,
      request.direction,
    ],
    queryFn: () => api<Page<Contact>>(searchPath('/contacts', query, filter, pageParams(request))),
    placeholderData: keepPreviousData,
  })
}

export function useContactOptions(query: string, filter: ContactFilter = {}) {
  const picker = useId()
  return useInfiniteQuery({
    queryKey: [
      ...contactsKey,
      'options',
      picker,
      query.trim(),
      filter.sectorId,
      filter.moduleId,
      filter.municipalityId,
      filter.organizationId,
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<Page<Contact>>(
        searchPath(
          '/contacts',
          query,
          filter,
          pageParams({ page: pageParam, sort: 'name', direction: 'asc' }),
        ),
      ),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((total, page) => total + page.items.length, 0)
      return loaded < last.total && last.items.length > 0 ? last.page + 1 : undefined
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
  })
}

export function useContactByPhone(phone: string) {
  const digits = normalizePhone(phone)
  return useQuery({
    queryKey: [...contactsKey, 'by-phone', digits],
    queryFn: () =>
      api<Page<Contact>>(
        searchPath(
          '/contacts',
          digits,
          {},
          pageParams({ page: 1, sort: 'name', direction: 'asc' }),
        ),
      ),
    enabled: digits.length >= 10,
    select: (page) =>
      page.items.find(
        (contact) => contact.phone !== null && normalizePhone(contact.phone) === digits,
      ) ?? null,
  })
}

export function useOrganizationMatch(text: string | null) {
  const namePart = organizationNameFromLabel(text)
  const query = useQuery({
    queryKey: [...organizationsKey, 'match', namePart],
    queryFn: () =>
      api<Page<Organization>>(
        searchPath(
          '/organizations',
          namePart,
          {},
          pageParams({ page: 1, sort: 'name', direction: 'asc' }),
        ),
      ),
    enabled: namePart !== '',
    select: (page) => {
      if (!text) {
        return null
      }
      const target = normalizeSearch(text)
      const labelMatch = page.items.find(
        (organization) =>
          normalizeSearch(organizationLabel(organization.name, organization.municipality.name)) ===
          target,
      )
      if (labelMatch) {
        return labelMatch
      }
      const matches = page.items.filter(
        (organization) => normalizeSearch(organization.name) === normalizeSearch(namePart),
      )
      return matches.length === 1 ? matches[0] : null
    },
  })
  return { organization: query.data ?? null, ready: namePart === '' || query.isFetched }
}

export function useContactPagination({
  query,
  filter = {},
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  itemCount,
}: {
  query: string
  filter?: ContactFilter
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => unknown
  itemCount: number
}) {
  const end = useRef<HTMLDivElement>(null)
  const resetKey = [
    query,
    filter.sectorId,
    filter.moduleId,
    filter.municipalityId,
    filter.organizationId,
  ].join('\u0000')

  useEffect(() => {
    end.current?.closest('[data-slot="dialog-body"]')?.scrollTo({ top: 0 })
  }, [resetKey])

  useEffect(() => {
    const target = end.current
    if (!target || !hasNextPage || isFetchingNextPage) {
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        void fetchNextPage()
      }
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, itemCount])

  return end
}

export function useContact(id: number, enabled: boolean) {
  return useQuery({
    queryKey: [...contactsKey, 'detail', id],
    queryFn: () => api<Contact>(`/contacts/${id}`),
    enabled,
  })
}

export const allContacts = 'all'

export function useContactFilter(): ContactFilterState {
  const { data: user } = useCurrentUser()
  const ownSector = user?.role === 'admin' ? undefined : (user?.sectorId ?? undefined)
  const [chosenSector, setChosenSector] = useState<string | null>(null)
  const [chosenModule, setChosenModule] = useState(allContacts)
  const [municipality, setChosenMunicipality] = useState<MunicipalityRef | null>(null)
  const [organization, setOrganization] = useState<Organization | null>(null)
  const sector = chosenSector ?? (ownSector !== undefined ? String(ownSector) : allContacts)
  const filter: ContactFilter = {
    sectorId: sector === allContacts ? undefined : Number(sector),
    moduleId: chosenModule === allContacts ? undefined : Number(chosenModule),
    municipalityId: municipality?.id,
    organizationId: organization?.id,
  }
  return {
    ownSector,
    sector,
    module: chosenModule,
    municipality,
    organization,
    filter,
    setSector: (value: string) => {
      setChosenSector(value)
      setChosenModule(allContacts)
    },
    setModule: setChosenModule,
    setMunicipality: (value: MunicipalityRef | null) => {
      setChosenMunicipality(value)
      if (value && organization?.municipality.id !== value.id) {
        setOrganization(null)
      }
    },
    setOrganization,
  }
}

function idParam(value: string | null) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : undefined
}

export function useContactFilterInAddress() {
  const { data: user } = useCurrentUser()
  const ownSector = user?.role === 'admin' ? undefined : (user?.sectorId ?? undefined)
  const { params, update } = useQueryState()
  const { data: municipalities = [] } = useOrganizationMunicipalities()
  const [chosenOrganization, setChosenOrganization] = useState<Organization | null>(null)
  const sector = params.get('setor') ?? (ownSector !== undefined ? String(ownSector) : allContacts)
  const module = params.get('modulo') ?? allContacts
  const municipalityId = idParam(params.get('municipio'))
  const organizationId = idParam(params.get('orgao'))
  const municipality = municipalities.find((item) => item.id === municipalityId) ?? null
  const { data: storedOrganization } = useOrganization(
    chosenOrganization?.id === organizationId ? undefined : organizationId,
  )
  const organization =
    [chosenOrganization, storedOrganization].find((item) => item?.id === organizationId) ?? null
  const filter: ContactFilter = {
    sectorId: sector === allContacts ? undefined : idParam(sector),
    moduleId: module === allContacts ? undefined : idParam(module),
    municipalityId,
    organizationId,
  }
  const setOrganization = (value: Organization | null) => {
    setChosenOrganization(value)
    update({ orgao: value ? String(value.id) : null, pagina: null })
  }
  return {
    query: params.get('busca') ?? '',
    setQuery: (value: string) => update({ busca: value === '' ? null : value, pagina: null }, true),
    ownSector,
    sector,
    module,
    municipality,
    organization,
    filter,
    setSector: (value: string) => update({ setor: value, modulo: null, pagina: null }),
    setModule: (value: string) =>
      update({ modulo: value === allContacts ? null : value, pagina: null }),
    setMunicipality: (value: MunicipalityRef | null) => {
      const keepOrganization = !value || organization?.municipality.id === value.id
      update({
        municipio: value ? String(value.id) : null,
        ...(keepOrganization ? {} : { orgao: null }),
        pagina: null,
      })
    },
    setOrganization,
  }
}

const activeModulesQuery = (sectorId: number) => ({
  queryKey: ['sectors', sectorId, 'active-modules'],
  queryFn: () => api<Module[]>(`/sectors/${sectorId}/active-modules`),
})

export function useActiveModules(sectorId: number | undefined) {
  return useQuery({ ...activeModulesQuery(sectorId ?? 0), enabled: sectorId !== undefined })
}

export function useActiveModulesOf(sectorIds: number[]) {
  return useQueries({
    queries: sectorIds.map(activeModulesQuery),
    combine: (results) => results.flatMap((result) => result.data ?? []),
  })
}

export type SavedContact = { name: string; phone: string; exists: boolean }

export type ImportResult = { created: number; existing: number; unavailable: number }

export function useSavedContacts(sectorId: number | undefined) {
  return useQuery({
    queryKey: ['sectors', sectorId, 'saved-contacts'],
    queryFn: () => api<SavedContact[]>(`/sectors/${sectorId}/saved-contacts`),
    enabled: sectorId !== undefined,
    retry: false,
  })
}

export function useImportContacts() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      sectorId,
      ...body
    }: {
      sectorId: number
      phones: string[]
      organizationId: number
    }) => api<ImportResult>(`/sectors/${sectorId}/saved-contacts/import`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: contactsKey }),
  })
}

export function useSaveContact() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: ContactInput & { id?: number }) =>
      id === undefined
        ? api<Contact>('/contacts', { method: 'POST', body })
        : api<Contact>(`/contacts/${id}`, { method: 'PUT', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: contactsKey }),
  })
}

export function useSaveContactName() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      api<Contact>(`/contacts/${id}/name`, { method: 'PUT', body: { name } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: contactsKey }),
  })
}
