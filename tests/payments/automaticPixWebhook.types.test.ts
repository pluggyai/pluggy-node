import { WebhookEventPayload } from '../../src/types'

describe('Pix Automático webhook payload type', () => {
  it('narrows to the charge ids by event', () => {
    const payload = {
      id: 'evt-1',
      event: 'automatic_pix_payment/completed',
      eventId: 'evt-1',
      paymentRequestId: 'pr-1',
      clientPaymentId: 'subscription-1',
      automaticPixPaymentId: 'charge-1',
      scheduleClientPaymentId: 'invoice-2026-12',
      endToEndId: 'E123',
    } as WebhookEventPayload
    if (payload.event !== 'automatic_pix_payment/completed') throw new Error('unreachable')
    expect([payload.clientPaymentId, payload.scheduleClientPaymentId]).toEqual([
      'subscription-1',
      'invoice-2026-12',
    ])
  })

  it('allows a charge without its own id', () => {
    const payload = {
      id: 'evt-2',
      event: 'automatic_pix_payment/created',
      eventId: 'evt-2',
      paymentRequestId: 'pr-1',
      clientPaymentId: null,
      automaticPixPaymentId: 'charge-0',
      scheduleClientPaymentId: null,
    } as WebhookEventPayload
    if (payload.event !== 'automatic_pix_payment/created') throw new Error('unreachable')
    expect(payload.scheduleClientPaymentId).toBeNull()
  })
})
