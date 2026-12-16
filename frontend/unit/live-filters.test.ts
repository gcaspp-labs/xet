import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  liveFilterKey,
  liveQuery,
  pendingFilterNames,
  ticketFilterNames,
} from '../src/lib/live-filters.ts'

const empty = { sectorIds: [], assigneeIds: [], organizationIds: [] }

test('a consulta das abas ao vivo fica vazia sem filtros', () => {
  assert.equal(liveQuery(empty, ticketFilterNames), '')
  assert.equal(liveQuery(empty, pendingFilterNames), '')
})

test('a consulta das abas ao vivo monta com um filtro e com vários em ordem estável', () => {
  const one = { sectorIds: [7], assigneeIds: [], organizationIds: [] }
  assert.equal(liveQuery(one, ticketFilterNames), 'sectorId=7')
  assert.equal(liveQuery(one, pendingFilterNames), 'sectorId=7')

  const many = { sectorIds: [9, 3], assigneeIds: [5], organizationIds: [4, 2] }
  assert.equal(
    liveQuery(many, ticketFilterNames),
    'sectorId=3&sectorId=9&assigneeId=5&organizationId=2&organizationId=4',
  )
  assert.equal(liveQuery(many, pendingFilterNames), 'sectorId=3&sectorId=9')
})

test('os mesmos filtros em ordem diferente dão a mesma consulta e a mesma chave', () => {
  const first = { sectorIds: [9, 3], assigneeIds: [5, 1], organizationIds: [4, 2] }
  const second = { sectorIds: [3, 9, 3], assigneeIds: [1, 5], organizationIds: [2, 4] }
  assert.equal(liveQuery(first, ticketFilterNames), liveQuery(second, ticketFilterNames))
  assert.deepEqual(
    liveFilterKey(first, ticketFilterNames),
    liveFilterKey(second, ticketFilterNames),
  )
  assert.equal(liveQuery(first, pendingFilterNames), liveQuery(second, pendingFilterNames))
  assert.deepEqual(
    liveFilterKey(first, pendingFilterNames),
    liveFilterKey(second, pendingFilterNames),
  )
})
