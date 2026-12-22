import assert from 'node:assert/strict'
import { test } from 'node:test'
import { forwardedLabel, groupForwardedLabel } from '../src/lib/forwarded.ts'

const plain = { forwarded: false, forwardedFrequently: false }
const forwarded = { forwarded: true, forwardedFrequently: false }
const frequent = { forwarded: true, forwardedFrequently: true }

test('a mensagem encaminhada mostra Encaminhada, e com frequência quando marcam', () => {
  assert.equal(forwardedLabel(plain), null)
  assert.equal(forwardedLabel(forwarded), 'Encaminhada')
  assert.equal(forwardedLabel(frequent), 'Encaminhada com frequência')
})

test('o grupo de fotos só mostra o rótulo quando todas as fotos são encaminhadas', () => {
  assert.equal(groupForwardedLabel([]), null)
  assert.equal(groupForwardedLabel([forwarded, plain]), null)
  assert.equal(groupForwardedLabel([forwarded, forwarded]), 'Encaminhada')
  assert.equal(groupForwardedLabel([forwarded, frequent]), 'Encaminhada')
  assert.equal(groupForwardedLabel([frequent, frequent]), 'Encaminhada com frequência')
})
