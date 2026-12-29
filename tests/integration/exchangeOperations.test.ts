import { PluggyClient } from '../../src/client'
import { Item } from '../../src/types'
import {
  createClient,
  createSandboxItem,
  deleteItemSafely,
  describeIntegration,
  INTEGRATION_TIMEOUT_MS,
} from './helpers'

jest.setTimeout(INTEGRATION_TIMEOUT_MS)

describeIntegration('Exchange operations (integration)', () => {
  let client: PluggyClient
  let item: Item

  beforeAll(async () => {
    client = createClient()
    item = await createSandboxItem(client)
  })

  afterAll(async () => {
    if (item) {
      await deleteItemSafely(client, item.id)
    }
  })

  it('fetchExchangeOperations returns a well-formed page', async () => {
    const page = await client.fetchExchangeOperations(item.id)
    expect(Array.isArray(page.results)).toBe(true)

    for (const operation of page.results) {
      expect(operation.id).toBeTruthy()
      expect(operation.itemId).toBe(item.id)
    }
  })

  it('fetchExchangeOperation returns the same record when fetched by id', async () => {
    const page = await client.fetchExchangeOperations(item.id)
    if (page.results.length === 0) return

    const first = page.results[0]
    const fetched = await client.fetchExchangeOperation(first.id)
    expect(fetched.id).toBe(first.id)
    expect(fetched.itemId).toBe(first.itemId)
  })
})
