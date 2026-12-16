import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compactPageNumbers, pageNumbers } from '../src/lib/page-numbers.ts'

const numbers = (list: (number | 'gap')[]) => list.filter((item) => item !== 'gap')

test('compactPageNumbers nunca mostra mais de 3 números, inclusive com 4 páginas', () => {
  for (let total = 1; total <= 12; total++) {
    for (let current = 1; current <= total; current++) {
      const list = compactPageNumbers(current, total)
      assert.ok(numbers(list).length <= 3, `total ${total}, página ${current}: ${list}`)
      assert.ok(list.includes(1), `total ${total}, página ${current}: falta a página 1`)
      assert.ok(list.includes(total), `total ${total}, página ${current}: falta a última página`)
      assert.ok(list.includes(current), `total ${total}, página ${current}: falta a página atual`)
    }
  }
})

test('compactPageNumbers compacta as 4 páginas em três números com reticências', () => {
  assert.deepEqual(compactPageNumbers(1, 4), [1, 2, 'gap', 4])
  assert.deepEqual(compactPageNumbers(2, 4), [1, 2, 'gap', 4])
  assert.deepEqual(compactPageNumbers(3, 4), [1, 'gap', 3, 4])
  assert.deepEqual(compactPageNumbers(4, 4), [1, 'gap', 3, 4])
})

test('compactPageNumbers mostra todas quando há até 3 páginas', () => {
  assert.deepEqual(compactPageNumbers(1, 1), [1])
  assert.deepEqual(compactPageNumbers(2, 3), [1, 2, 3])
})

test('compactPageNumbers no meio de 6 páginas mostra a primeira, a atual e a última', () => {
  assert.deepEqual(compactPageNumbers(1, 6), [1, 2, 'gap', 6])
  assert.deepEqual(compactPageNumbers(3, 6), [1, 'gap', 3, 'gap', 6])
  assert.deepEqual(compactPageNumbers(6, 6), [1, 'gap', 5, 6])
})

test('pageNumbers no computador mantém os números todos até 7 páginas', () => {
  assert.deepEqual(pageNumbers(4, 7), [1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(pageNumbers(1, 10), [1, 2, 'gap', 10])
  assert.deepEqual(pageNumbers(5, 10), [1, 'gap', 4, 5, 6, 'gap', 10])
})
