import { expect, test } from '@playwright/test'
import {
  liveFilterKey,
  liveQuery,
  pendingFilterNames,
  ticketFilterNames,
} from '../src/lib/live-filters'

const empty = { sectorIds: [], assigneeIds: [], organizationIds: [] }

test('a consulta das abas ao vivo fica vazia sem filtros', () => {
  expect(liveQuery(empty, ticketFilterNames)).toBe('')
  expect(liveQuery(empty, pendingFilterNames)).toBe('')
})

test('a consulta das abas ao vivo monta com um filtro e com vários em ordem estável', () => {
  const one = { sectorIds: [7], assigneeIds: [], organizationIds: [] }
  expect(liveQuery(one, ticketFilterNames)).toBe('sectorId=7')
  expect(liveQuery(one, pendingFilterNames)).toBe('sectorId=7')

  const many = { sectorIds: [9, 3], assigneeIds: [5], organizationIds: [4, 2] }
  expect(liveQuery(many, ticketFilterNames)).toBe(
    'sectorId=3&sectorId=9&assigneeId=5&organizationId=2&organizationId=4',
  )
  expect(liveQuery(many, pendingFilterNames)).toBe('sectorId=3&sectorId=9')
})

test('os mesmos filtros em ordem diferente dão a mesma consulta e a mesma chave', () => {
  const first = { sectorIds: [9, 3], assigneeIds: [5, 1], organizationIds: [4, 2] }
  const second = { sectorIds: [3, 9, 3], assigneeIds: [1, 5], organizationIds: [2, 4] }
  expect(liveQuery(first, ticketFilterNames)).toBe(liveQuery(second, ticketFilterNames))
  expect(liveFilterKey(first, ticketFilterNames)).toEqual(liveFilterKey(second, ticketFilterNames))
  expect(liveQuery(first, pendingFilterNames)).toBe(liveQuery(second, pendingFilterNames))
  expect(liveFilterKey(first, pendingFilterNames)).toEqual(
    liveFilterKey(second, pendingFilterNames),
  )
})
