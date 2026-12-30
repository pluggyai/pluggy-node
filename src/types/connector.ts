export const CONNECTOR_TYPES = [
  'PERSONAL_BANK',
  'BUSINESS_BANK',
  'INVOICE',
  'INVESTMENT',
  'TELECOMMUNICATION',
  'DIGITAL_ECONOMY',
  'PAYMENT_ACCOUNT',
  'OTHER',
] as const
/**
 * @typedef ConnectorType
 * Type of connectors available
 */
export type ConnectorType = typeof CONNECTOR_TYPES[number]

export const PRODUCT_TYPES = [
  'ACCOUNTS',
  'CREDIT_CARDS',
  'TRANSACTIONS',
  'PAYMENT_DATA',
  'INVESTMENTS',
  'INVESTMENTS_TRANSACTIONS',
  'IDENTITY',
  'BROKERAGE_NOTE',
  'MOVE_SECURITY',
  'LOANS',
  'ACCOUNT_STATEMENTS',
  'EXCHANGE_OPERATIONS',
] as const

export type ProductType = typeof PRODUCT_TYPES[number]

export const CREDENTIAL_TYPES = [
  'number',
  'password',
  'text',
  'image',
  'select',
  'ethaddress',
  'hcaptcha',
] as const
/**
 * @typedef CredentialType
 * credential type, used to show a proper form input to the user
 *  'number' -> numeric only data
 *  'text' -> alpha-numeric data
 *  'password' -> alpha-numeric password, must be obfuscated
 *  'image' -> a QR code needs to be decoded (QR is provided in the credential.data field)
 *  'select' -> credential has to be picked from values listed in credential.options field
 */
export type CredentialType = typeof CREDENTIAL_TYPES[number]

export type CredentialSelectOption = {
  /** Value of the option */
  value: string
  /** Displayable text or label of the option */
  label: string
}

export type ConnectorCredential = {
  /** parameter label that describes it */
  label: string
  /** parameter key name */
  name: string
  /** type of parameter to create the form */
  type?: CredentialType
  /** If parameter is used for MFA. */
  mfa?: boolean
  /** If parameter is image, base64 string is provided */
  data?: string
  /** Assistive information to help the user provide us the credential */
  assistiveText?: string
  /** Available options if credential is of type 'select' */
  options?: CredentialSelectOption[]
  /** Regex to validate input */
  validation?: string
  /** Error message of input validation on institution language */
  validationMessage?: string
  /** Input's placeholder for help */
  placeholder?: string
  /** Is this credential optional? */
  optional?: boolean
  /** Applies to MFA credential only - Detailed information that includes details/hints that the user should be aware of */
  instructions?: string
  /** Parameter expiration date, input value should be submitted before this date. */
  expiresAt?: Date
}

export type ConnectorHealthDetails = {
  /** Percentage of connections that have been working as expected in the last 6 hours. */
  connectionRateLast6Hours: number | null
  /** Total connections in the last 6 hours for this connector */
  connectionsLast6Hours: number | null
  /** Detailed error message about the current connector status */
  error?: string
}

/**
 * What is broken, as opposed to how badly (severity) or how far along Pluggy is
 * (state). Use it to group the same problem across institutions, and to decide
 * which incidents are worth showing your own users: a SCHEDULED_MAINTENANCE and
 * a TRANSACTIONS_MISSING both read as "degraded" otherwise. OTHER means Pluggy
 * has not classified it, not that nothing is wrong.
 */
export const CONNECTOR_INCIDENT_TYPES = [
  /** Whether you can connect at all. */
  'CONNECTOR_UNAVAILABLE',
  'CONNECTOR_DEGRADED',
  'INSTITUTION_OUTAGE',
  'SCHEDULED_MAINTENANCE',
  /** It answers, but the connection does not complete or does not refresh. */
  'CONSENT_ERROR',
  'CONNECTION_NOT_UPDATING',
  'PARTIAL_SUCCESS',
  /** It connects and syncs, but what comes back is wrong or incomplete. */
  'ACCOUNTS_MISSING',
  'BALANCE_INCORRECT',
  'TRANSACTIONS_MISSING',
  'TRANSACTIONS_INCORRECT',
  'TRANSACTIONS_INSTALLMENTS_ISSUE',
  'INVESTMENTS_MISSING',
  'INVESTMENTS_INCORRECT',
  'IDENTITY_MISSING',
  'HISTORICAL_DATA_MISSING',
  /** Pluggy's own platform, not the institution's. */
  'WEBHOOK_DELAY',
  'PAYMENT_FAILURE',
  'OTHER',
] as const
export type ConnectorIncidentType = (typeof CONNECTOR_INCIDENT_TYPES)[number]

/** Product line an incident affects. */
export const CONNECTOR_INCIDENT_PRODUCTS = [
  'dados',
  'pis',
  'pis-agendado',
  'pixauto',
  'smart',
  'infra',
] as const
export type ConnectorIncidentProduct = (typeof CONNECTOR_INCIDENT_PRODUCTS)[number]

export const CONNECTOR_INCIDENT_KINDS = ['INCIDENT', 'MAINTENANCE'] as const
/** Whether this is an unplanned incident or a planned maintenance window. */
export type ConnectorIncidentKind = (typeof CONNECTOR_INCIDENT_KINDS)[number]

export const CONNECTOR_INCIDENT_SEVERITIES = [
  'DEGRADED',
  'PARTIAL_OUTAGE',
  'MAJOR_OUTAGE',
  'MAINTENANCE',
] as const
/** How badly the institution is affected. */
export type ConnectorIncidentSeverity = (typeof CONNECTOR_INCIDENT_SEVERITIES)[number]

export const CONNECTOR_INCIDENT_STATES = [
  'INVESTIGATING',
  'IDENTIFIED',
  'MONITORING',
  'SCHEDULED',
] as const
/** Where the incident is in its lifecycle. Resolved incidents are never listed. */
export type ConnectorIncidentState = (typeof CONNECTOR_INCIDENT_STATES)[number]

/**
 * An incident affecting a connector right now, as published on
 * https://status.pluggy.ai. Describes the institution, not your own
 * connections — see ConnectorHealthDetails for those.
 */
export type ConnectorIncident = {
  /** Identifier of the incident on the status page. */
  id: string
  /** Short, customer-facing summary. Safe to show to your own users. */
  title: string
  /** Longer explanation, when there is one. */
  description: string | null
  type: ConnectorIncidentType
  product: ConnectorIncidentProduct
  kind: ConnectorIncidentKind
  severity: ConnectorIncidentSeverity
  state: ConnectorIncidentState
  /** When the incident began. */
  startedAt: string
  /** When the incident was last updated. */
  updatedAt: string | null
  /** Permalink to the full timeline and postmortem on the status page. */
  url: string
}

export type Connector = {
  /** Primary identifier of the connector */
  id: number
  /** Financial institution name */
  name: string
  /** Url of the institution that the connector represents */
  institutionUrl: string
  /** Image url of the institution. */
  imageUrl: string
  /** Primary color of the institution */
  primaryColor: string
  /** Type of the connector */
  type: ConnectorType
  /** Country of the institution */
  country: string
  /** List of parameters needed to execute the connector */
  credentials: ConnectorCredential[]
  /** Has MFA steps */
  hasMFA: boolean
  /** If true, connector has an Oauth login */
  oauth?: boolean
  /** (only for OAuth connector) this URL is used to connect the user and on success it will redirect to create the new item */
  oauthUrl?: string
  /** object with information that descirbes current state of the institution connector */
  health: {
    /**
     * Current status of the connector.
     * ONLINE - the connector is working as expected
     * OFFLINE - the connector is not currently available (API will refuse all connections with 400 status error)
     * UNSTABLE - the connector is working but with degraded performance
     */
    status: 'ONLINE' | 'OFFLINE' | 'UNSTABLE'
    /**
     * Newly released connectors may be in 'BETA' stage for a while, which means that it
     * might be pending for some features, bugfixes and improvements (your feedback is more than welcome!).
     * Once the connector is fully productive, stage field will be set to 'null'.
     */
    stage: 'BETA' | null
    /**
     * Incidents currently affecting this connector, worst first. Absent when
     * there are none, so its presence is the signal. Only incidents active at
     * this moment are listed: a scheduled maintenance appears once its window
     * opens, not when it is announced.
     *
     * Use it to warn a user before they pick a bank that is known to be
     * failing, rather than after their connection fails.
     */
    incidents?: ConnectorIncident[]
    /**
     * Detailed information about how the connector is performing, and/or
     * more context about the current status of the connector.
     */
    details?: ConnectorHealthDetails
  }
  /** Indicates that the connector is Open Finance */
  isOpenFinance: boolean
  /** Indicates that the connector is sandbox */
  isSandbox: boolean
  /** Indicates that the connector supports Payment Initiation */
  supportsPaymentInitiation: boolean
  /** Indicates that the connector supports Scheduled Payments */
  supportsScheduledPayments: boolean
  /** Indicates that the connector supports Smart Transfers */
  supportsSmartTransfers: boolean
  /** Indicates that the connector supports Automatic Pix */
  supportsAutomaticPix: boolean
  /** Indicates that the connector supports Pix por biometria */
  supportsPixBiometric?: boolean
  /** Indicates that the connector supports Boleto Management */
  supportsBoletoManagement: boolean
  /** Url where user can reset their account password */
  resetPasswordUrl?: string
  /** list of products supported by the institution */
  products: ProductType[]
  /**
   * Which sub-products the institution serves, in the Open Finance directory's own vocabulary
   * (for example `INVESTMENTS:TREASURE_TITLES`, `CREDIT_OPERATIONS:INVOICE_FINANCINGS`).
   * Absent for direct connectors, which have no Open Finance participant.
   */
  productCoverage?: string[]
  /** Connector creation date */
  createdAt: Date
  /** Date of last modification of the connector */
  updatedAt?: Date
}

export type ConnectorFilters = {
  /** Connector´s name or alike name */
  name?: string
  /** list of countries to filter available connectors */
  countries?: string[]
  /** list of types to filter available connectors */
  types?: ConnectorType[]
  /** recovers sandbox connectors. Default: false */
  sandbox?: boolean
  /** filters in (true) or out (false) open finance connectors. Default: undefined */
  isOpenFinance?: boolean
  /** filters in (true) or out (false) payment initiation connectors. Default: undefined */
  supportsPaymentInitiation?: boolean
  /** filters in (true) or out (false) connectors that support Pix por biometria. Default: undefined */
  supportsPixBiometric?: boolean
}
