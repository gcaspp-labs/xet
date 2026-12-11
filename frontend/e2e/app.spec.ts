import { expect } from '@playwright/test'
import { test } from './fixtures'

test('backend responde pelo proxy', async ({ request }) => {
  const response = await request.get('/health')
  expect(response.ok()).toBeTruthy()
  expect(await response.json()).toEqual({ status: 'ok' })
})
