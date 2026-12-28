import { CurrencyCode } from './common'

export const EXCHANGE_OPERATION_TYPES = ['BUY', 'SELL'] as const
/**
 * Type of operation: the value the institution reports. Others can appear: handle unknown strings.
 * - `BUY`: Reported as a purchase of foreign currency
 * - `SELL`: Reported as a sale of foreign currency
 */
export type ExchangeOperationType = typeof EXCHANGE_OPERATION_TYPES[number] | (string & {})

export const EXCHANGE_OPERATION_EVENT_TYPES = [
  'CONTRACTING', // The operation was contracted
  'AMENDMENT', // The terms of the operation were changed
  'CANCELLATION', // The operation was cancelled
  'SETTLEMENT', // The operation was settled, in full or in part
  'WRITE_OFF', // The operation was written off
  'WRITE_OFF_REVERSAL', // A write-off was reversed
  'ANNULMENT', // The operation was annulled
  'OTHER', // A value not covered by the ones above
] as const
/** Kind of event */
export type ExchangeOperationEventType = typeof EXCHANGE_OPERATION_EVENT_TYPES[number]

export const EXCHANGE_OPERATION_FOREIGN_CURRENCY_DELIVERIES = [
  'DOMESTIC_FOREIGN_CURRENCY_ACCOUNT', // Foreign currency deposit account in Brazil
  'EXPORTER_ACCOUNT_OR_PAYMENT_ABROAD', // Exporter's deposit or payment account at an institution abroad
  'CASH_OR_TRAVELLERS_CHEQUES', // Cash or traveller's cheques
  'PREPAID_CARD', // Prepaid card
  'WIRE_TRANSFER', // Wire transfer
  'NO_MOVEMENT', // No movement of funds
  'OTHERS', // The institution's generic "others" option
  'SIGHT_LETTER_OF_CREDIT', // Sight letter of credit
  'TERM_LETTER_OF_CREDIT', // Term letter of credit
  'DEPOSIT_ACCOUNT', // Deposit account
  'CHEQUE', // Cheque
  'SECURITIES', // Securities
  'SYMBOLIC', // Symbolic operation
  'EXPORTER_ACCOUNT_HELD_ABROAD', // Exporter's deposit account held abroad
  'RECIPROCAL_PAYMENTS_AGREEMENT', // Reciprocal payments and credits agreement
  'OTHER', // A value not covered by the ones above
] as const
/** How the foreign currency is delivered */
export type ExchangeOperationForeignCurrencyDelivery = typeof EXCHANGE_OPERATION_FOREIGN_CURRENCY_DELIVERIES[number]

/** An amount and its currency */
export type ExchangeOperationMoney = {
  /** Amount */
  amount: number
  /** ISO 4217 currency code */
  currencyCode: CurrencyCode
}

/** A financial institution */
export type ExchangeOperationInstitution = {
  /** CNPJ, as reported by the institution. It can be alphanumeric. */
  cnpj: string
  /** Name of the institution */
  name: string | null
}

/** Party abroad in the event */
export type ExchangeOperationForeignParty = {
  /** Name of the party */
  name: string | null
  /** Country of the party */
  countryCode: string | null
  /** Code of the relationship between the client and the party */
  relationshipCode: string | null
}

/**
 * Something that happened to an exchange operation. It carries only the values the institution
 * reported for it.
 */
export type ExchangeOperationEvent = {
  /** Sequence number of the event, assigned by the Central Bank of Brazil */
  sequenceNumber: string
  /** Kind of event */
  type: ExchangeOperationEventType
  /** When the event happened */
  date: Date
  /** Due date of the operation, as YYYY-MM-DD */
  dueDate: string | null
  /** Exchange rate, in BRL per unit of foreign currency */
  exchangeRate: ExchangeOperationMoney | null
  /** Value of the operation in BRL */
  localAmount: ExchangeOperationMoney | null
  /** Value of the operation in the foreign currency */
  foreignAmount: ExchangeOperationMoney | null
  /** Outstanding balance of the operation */
  outstandingBalance: ExchangeOperationMoney | null
  /**
   * Total effective rate (VET): cost in BRL per unit of foreign currency, including fees and
   * taxes. It is not a total amount.
   */
  totalEffectiveRate: ExchangeOperationMoney | null
  /** Share of the local currency advanced, as a fraction: 1 is 100% */
  advanceRate: number | null
  /** How the foreign currency is delivered */
  foreignCurrencyDelivery: ExchangeOperationForeignCurrencyDelivery | null
  /** 5 digit code of the nature of the operation, as reported by the institution */
  categoryCode: string | null
  /** Party abroad in the event */
  foreignParty: ExchangeOperationForeignParty | null
}

/**
 * A foreign exchange operation. Amendments are not applied to it: apart from `outstandingBalance`
 * and `dueDate`, it keeps the values it was contracted with, and later changes appear only in
 * `events`.
 */
export type ExchangeOperation = {
  /** Primary identifier */
  id: string
  /** Identifier of the item linked to the operation */
  itemId: string
  /** Identifier of the operation at the institution */
  providerId: string
  /**
   * Registration number of the operation at the Central Bank of Brazil. An operation can be shared
   * before it has one.
   */
  operationNumber: string | null
  /** Type of operation */
  type: ExchangeOperationType
  /** When the operation was contracted */
  operationDate: Date
  /** Due date of the operation, as YYYY-MM-DD */
  dueDate: string
  /** Institution authorized to carry out the operation */
  institution: ExchangeOperationInstitution
  /** Intermediary institution of the operation */
  intermediary: ExchangeOperationInstitution | null
  /** Exchange rate, in BRL per unit of foreign currency */
  exchangeRate: ExchangeOperationMoney
  /** Value of the operation in BRL */
  localAmount: ExchangeOperationMoney
  /** Value of the operation in the foreign currency */
  foreignAmount: ExchangeOperationMoney
  /** Outstanding balance of the operation */
  outstandingBalance: ExchangeOperationMoney | null
  /**
   * Total effective rate (VET): cost in BRL per unit of foreign currency, including fees and
   * taxes. It is not a total amount.
   */
  totalEffectiveRate: ExchangeOperationMoney | null
  /** Share of the local currency advanced, as a fraction: 1 is 100% */
  advanceRate: number | null
  /** How the foreign currency is delivered */
  foreignCurrencyDelivery: ExchangeOperationForeignCurrencyDelivery
  /** 5 digit code of the nature of the operation, as reported by the institution */
  categoryCode: string
  /**
   * Events of the operation, oldest first. `null` when they were never collected, empty when the
   * institution has none.
   */
  events: ExchangeOperationEvent[] | null
  /** When the operation was first stored */
  createdAt: Date
  /** When the operation was last stored */
  updatedAt: Date
}

export type ExchangeOperationCursorFilters = {
  /** Cursor taken from the `after` query parameter of the previous page's `next` value */
  after?: string
}
