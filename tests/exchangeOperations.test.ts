import nock from 'nock'
import { recordRequests, setupAuth } from './utils'
import { PluggyClient } from '../src/client'

const API_URL = process.env.PLUGGY_API_URL!

const operation = {
  id: '0b0c2c5e-5a0c-4b7e-9a63-0d4e8a1c2f11',
  itemId: 'a5c763cb-0952-457b-9936-630f79c5b016',
  providerId: '92792126019929240',
  operationNumber: '393874649456',
  type: 'BUY',
  operationDate: '2026-03-07T08:30:00.000Z',
  dueDate: '2026-09-07',
  institution: {
    cnpj: '12345678000195',
    name: 'Banco Exemplo',
  },
  intermediary: null,
  exchangeRate: {
    amount: 5.1234,
    currencyCode: 'BRL',
  },
  localAmount: {
    amount: 51234,
    currencyCode: 'BRL',
  },
  foreignAmount: {
    amount: 10000,
    currencyCode: 'USD',
  },
  outstandingBalance: {
    amount: 4000,
    currencyCode: 'USD',
  },
  totalEffectiveRate: null,
  advanceRate: 1,
  foreignCurrencyDelivery: 'WIRE_TRANSFER',
  categoryCode: '90302',
  events: [
    {
      sequenceNumber: '000000000001',
      type: 'SETTLEMENT',
      date: '2026-06-07T08:30:00.000Z',
      dueDate: null,
      exchangeRate: null,
      localAmount: null,
      foreignAmount: {
        amount: 6000,
        currencyCode: 'USD',
      },
      outstandingBalance: null,
      totalEffectiveRate: null,
      advanceRate: null,
      foreignCurrencyDelivery: null,
      categoryCode: null,
      foreignParty: {
        name: 'ACME Corp',
        countryCode: 'US',
        relationshipCode: '50',
      },
    },
  ],
  createdAt: '2026-12-28T12:00:00.000Z',
  updatedAt: '2026-12-28T12:00:00.000Z',
}

const client = () => new PluggyClient({ clientId: '123', clientSecret: '456' })

describe('exchange operations', () => {
  beforeEach(() => {
    nock.cleanAll()
    setupAuth()
  })

  it('requests the first page with only itemId', async () => {
    const seen = recordRequests(API_URL, { results: [], next: null })

    await client().fetchExchangeOperations(operation.itemId)

    expect(seen.filter(r => r.startsWith('GET'))).toEqual([
      `GET /exchange-operations?itemId=${operation.itemId}`,
    ])
  })

  it('sends the after cursor taken from next, encoded', async () => {
    const cursor = 'abc+def/ghi=='
    const next = `?itemId=${operation.itemId}&after=${encodeURIComponent(cursor)}`
    const seen = recordRequests(API_URL, { results: [operation], next })

    const page = await client().fetchExchangeOperations(operation.itemId)
    const after = new URLSearchParams(page.next!).get('after')!
    await client().fetchExchangeOperations(operation.itemId, { after })

    expect(after).toBe(cursor)
    expect(seen[seen.length - 1]).toBe(
      `GET /exchange-operations?after=${encodeURIComponent(cursor)}&itemId=${operation.itemId}`
    )
  })

  it('fetches one operation, reviving date-times and keeping dates and nulls', async () => {
    const mock = nock(API_URL)
      .get(`/exchange-operations/${operation.id}`)
      .reply(200, operation)

    const result = await client().fetchExchangeOperation(operation.id)

    expect(result).toEqual({
      ...operation,
      operationDate: new Date(operation.operationDate),
      createdAt: new Date(operation.createdAt),
      updatedAt: new Date(operation.updatedAt),
      events: [{ ...operation.events[0], date: new Date(operation.events[0].date) }],
    })
    expect(mock.isDone()).toBeTruthy()
  })

  it('keeps null events and passes unknown enum values through', async () => {
    nock(API_URL)
      .get(`/exchange-operations/${operation.id}`)
      .reply(200, { ...operation, type: 'SWAP', events: null })

    const result = await client().fetchExchangeOperation(operation.id)

    expect(result.events).toBeNull()
    expect(result.type).toBe('SWAP')
  })
})
