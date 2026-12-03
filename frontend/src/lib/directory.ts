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
import { type Page, type PageRequest, pageParams, useQueryState } from '@/lib/paging'

export type MunicipalityRef = { id: number; name: string }

export type Municipality = MunicipalityRef & { audespCode: string }

export type Organization = {
  id: number
  name: string
  cnpj: string | null
  municipality: MunicipalityRef
  // Código do órgão no legado, que preenche o campo Cliente do lançamento.
  legacyCode: string | null
}

export type Contact = {
  id: number
  name: string
  // Vazio só em contato criado por mensagem sem telefone conhecido.
  phone: string | null
  registered: boolean
  // Versão da foto do WhatsApp; nula quando o contato não tem foto (spec #482).
  photoVersion: string | null
  organization: Organization | null
  sectors: { id: number; name: string }[]
  modules: ContactModule[]
}

export type ContactModule = { id: number; sectorId: number; name: string }

// Sugestão da consulta de CNPJ; sem município, ele fica para escolher à mão.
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

// Sem setor, módulo, município ou órgão, a busca vale para todos.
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

// Os municípios não têm cadastro: a lista não muda enquanto a tela está aberta.
export function useMunicipalities(enabled: boolean) {
  return useQuery({
    queryKey: ['municipalities'],
    queryFn: () => api<Municipality[]>('/municipalities'),
    enabled,
    staleTime: Infinity,
  })
}

// Municípios que têm órgão, para o filtro de contatos; salvar um órgão atualiza a lista.
export function useOrganizationMunicipalities() {
  return useQuery({
    queryKey: [...organizationsKey, 'municipalities'],
    queryFn: () => api<MunicipalityRef[]>('/organizations/municipalities'),
  })
}

// Colunas pelas quais a lista de órgãos ordena, com o nome no endereço da tela.
export type OrganizationSort = 'name' | 'municipality' | 'cnpj'
export const organizationColumns: Record<string, OrganizationSort> = {
  nome: 'name',
  municipio: 'municipality',
  cnpj: 'cnpj',
}
export const defaultOrganizationColumn = 'nome'

// Busca por nome, município ou CNPJ, só nos órgãos do município, se informado, em
// páginas de 20 feitas no servidor; sem termo, lista todos; sem página nem ordem, a
// primeira página por nome.
export function useOrganizations(
  query: string,
  municipalityId?: number,
  request: PageRequest<OrganizationSort> = { page: 1, sort: 'name', direction: 'asc' },
) {
  return useQuery({
    queryKey: [
      ...organizationsKey,
      query.trim(),
      municipalityId,
      request.page,
      request.sort,
      request.direction,
    ],
    queryFn: () =>
      api<Page<Organization>>(
        searchPath('/organizations', query, { municipalityId }, pageParams(request)),
      ),
    placeholderData: keepPreviousData,
  })
}

// Os mesmos órgãos da busca, em consulta contínua para os seletores: cada página de 20
// vem do servidor quando a lista chega ao fim. Mudar o termo ou o município volta à
// página 1, também ao digitar de novo o mesmo termo. A chave difere da de
// useOrganizations porque o formato do dado é outro, e leva o id do seletor: dois
// seletores abertos ao mesmo tempo (filtro e cadastro) não dividem as páginas, então
// limpar a busca de um nunca devolve as páginas que o outro já carregou.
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
    // Sair de uma busca joga fora as páginas dela: voltar a ela recomeça na página 1.
    gcTime: 0,
  })
}

// Um órgão pelo id, para o filtro de contatos guardado no endereço.
export function useOrganization(id: number | undefined) {
  return useQuery({
    queryKey: [...organizationsKey, 'detail', id],
    queryFn: () => api<Organization>(`/organizations/${id}`),
    enabled: id !== undefined,
  })
}

// Parte de um clique e não salva nada: é uma mutação só para não repetir a chamada à API externa.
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
    // A busca de contatos mostra o nome, o município e o CNPJ do órgão.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: organizationsKey }),
        queryClient.invalidateQueries({ queryKey: contactsKey }),
      ]),
  })
}

// O que os filtros de contatos mostram e mudam (ver ContactFilters).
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

// Colunas pelas quais a lista de contatos ordena, com o nome no endereço da tela.
export type ContactSort = 'name' | 'organization'
export const contactColumns: Record<string, ContactSort> = { nome: 'name', orgao: 'organization' }
export const defaultContactColumn = 'nome'

// Busca por nome do contato, do órgão ou do município, telefone ou CNPJ, dentro do
// filtro, em páginas de 20 feitas no servidor; sem página nem ordem, a primeira
// página por nome.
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

// A mesma busca de contatos em consulta contínua para o "Novo chamado": cada página de
// 20 vem do servidor quando a lista chega ao fim, respeitando a busca e os filtros.
// Mudar o termo ou um filtro volta à página 1, também ao repetir o mesmo termo. A chave
// leva o id da lista, como em useOrganizationOptions, e fica sob contactsKey para salvar
// um contato ou um órgão atualizar a lista.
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
    // Sair de uma busca joga fora as páginas dela: voltar a ela recomeça na página 1.
    gcTime: 0,
  })
}

// A rolagem da lista em consulta contínua das janelas: mudar a busca ou um filtro recomeça a
// lista na página 1, com a rolagem de volta ao topo; a próxima página vem quando o fim da lista
// aparece na rolagem, também quando a lista cabe na janela e não há o que rolar. O ref do fim da
// lista continua no componente. O corpo rolável é o da janela que contém a lista, e não outro
// corpo aberto na página.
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

  // Nova busca ou outro filtro: a lista recomeça na página 1, e a rolagem volta ao topo.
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

// Valor do filtro que mostra todos os setores ou módulos.
export const allContacts = 'all'

// Filtro da busca de contatos (spec.md, Setores e módulos do contato): abre em
// "Meu setor", com opção de ver todos; o administrador abre em todos e escolhe
// entre os setores.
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
    // O órgão acompanha o município: o de outra cidade sai do filtro.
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

// O mesmo filtro e a busca, guardados no endereço da tela (?busca=, ?setor=, ?modulo=,
// ?municipio=, ?orgao=) para voltar ao mesmo lugar; mudar a busca ou um filtro volta
// à página 1. O órgão vem do endereço só pelo id: o escolhido nesta tela já está à
// mão; ao reabrir o endereço, é lido da API, com ou sem contatos encontrados.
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
    // O órgão acompanha o município: o de outra cidade sai do filtro.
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

// Módulos ativos de um setor, para o filtro da busca.
export function useActiveModules(sectorId: number | undefined) {
  return useQuery({ ...activeModulesQuery(sectorId ?? 0), enabled: sectorId !== undefined })
}

// Módulos ativos de vários setores, para o cadastro do contato.
export function useActiveModulesOf(sectorIds: number[]) {
  return useQueries({
    queries: sectorIds.map(activeModulesQuery),
    combine: (results) => results.flatMap((result) => result.data ?? []),
  })
}

export type SavedContact = { name: string; phone: string; exists: boolean }

export type ImportResult = { created: number; existing: number; unavailable: number }

// Agenda do número do setor. Sem nova tentativa: número desconectado é um aviso, não uma falha passageira.
export function useSavedContacts(sectorId: number | undefined) {
  return useQuery({
    queryKey: ['sectors', sectorId, 'saved-contacts'],
    queryFn: () => api<SavedContact[]>(`/sectors/${sectorId}/saved-contacts`),
    enabled: sectorId !== undefined,
    retry: false,
  })
}

// Envia só os telefones escolhidos; o servidor lê os nomes de novo.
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

// Salva só o nome de um contato não cadastrado, que continua não cadastrado.
export function useSaveContactName() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      api<Contact>(`/contacts/${id}/name`, { method: 'PUT', body: { name } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: contactsKey }),
  })
}
