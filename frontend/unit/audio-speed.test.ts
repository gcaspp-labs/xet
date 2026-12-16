import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audioSpeedLabel, nextAudioSpeed } from '../src/lib/audio-speed.ts'

test('o ciclo de velocidade passa por 1×, 1,5×, 2× e volta a 1×', () => {
  assert.equal(nextAudioSpeed(1), 1.5)
  assert.equal(nextAudioSpeed(1.5), 2)
  assert.equal(nextAudioSpeed(2), 1)
})

test('o rótulo da velocidade usa vírgula decimal e o sinal de multiplicação', () => {
  assert.equal(audioSpeedLabel(1), '1×')
  assert.equal(audioSpeedLabel(1.5), '1,5×')
  assert.equal(audioSpeedLabel(2), '2×')
})
