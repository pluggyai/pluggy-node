import got, { Got, HTTPError, Method, RetryObject } from 'got'
import * as jwt from 'jsonwebtoken'
import { deserializeJSONWithDates } from './transforms'

const {
  version: pluggyNodeVersion,
  dependencies: { got: gotVersion },
  // eslint-disable-next-line @typescript-eslint/no-var-requires
} = require('../package.json')

const _30_SECONDS = 30 * 1000

type QueryParameters = { [key: string]: number | number[] | string | string[] | boolean }

const DEFAULT_API_URL = 'https://api.pluggy.ai'
/** Same API, behind a load balancer that asks for a client certificate (mTLS). */
const MTLS_API_URL = 'https://matls-api.pluggy.ai'

export type ClientCertificate = {
  /** Certificate registered for the application in the Dashboard, in PEM format */
  cert: string | Buffer
  /** Private key of the certificate, in PEM format. It is never sent to Pluggy. */
  key: string | Buffer
  /** Passphrase of the private key, when it is encrypted */
  passphrase?: string
}

export type ClientParams = {
  /** Pluggy Client ID */
  clientId: string
  /** Pluggy Client Secret */
  clientSecret: string
  /** API base URL. Takes precedence over the PLUGGY_API_URL environment variable. */
  baseUrl?: string
  /**
   * Client certificate to present on every request (mTLS). When it is set, the default API base
   * URL is https://matls-api.pluggy.ai, the only host that asks for the certificate.
   */
  clientCertificate?: ClientCertificate
}

/**
 * Endpoints are built by interpolating caller-provided ids into a path. Query
 * parameters always go through `params`, so a legitimate endpoint never has a
 * query or fragment delimiter, a percent-encoded sequence, a backslash, a
 * control character or whitespace, a dot segment, or an empty segment. Any of
 * those means an id changed the shape of the request, so refuse to send it.
 */
// eslint-disable-next-line no-control-regex
const UNSAFE_ENDPOINT = /[?#%\\\u0000-\u0020\u007f]|(^|\/)\.{1,2}(\/|$)|\/\/|^\/|\/$/

export function assertSafeEndpoint(endpoint: string): void {
  if (!endpoint || UNSAFE_ENDPOINT.test(endpoint)) {
    throw new Error(`Refusing to request an unsafe endpoint: ${JSON.stringify(endpoint)}`)
  }
}

/**
 * Retry delay for API requests. got also retries network errors and timeouts by default. The API
 * may already have processed a write that failed that way, so only a 429 or a read is sent again.
 */
export function retryDelay({ error, computedValue }: RetryObject): number {
  return error.response || error.options.method === 'GET' ? computedValue : 0
}

export class BaseApi {
  protected apiKey: string
  protected clientId: string
  protected clientSecret: string
  protected baseUrl?: string
  protected clientCertificate?: ClientCertificate
  protected defaultHeaders: Record<string, string>
  protected serviceInstance: Got

  constructor(params: ClientParams) {
    const { clientId, clientSecret, baseUrl, clientCertificate } = params
    const { PLUGGY_API_URL } = process.env

    if (clientCertificate && !(clientCertificate.cert && clientCertificate.key)) {
      throw new Error('clientCertificate requires both cert and key')
    }
    this.clientCertificate = clientCertificate

    const defaultUrl = clientCertificate ? MTLS_API_URL : DEFAULT_API_URL
    this.baseUrl = (baseUrl || PLUGGY_API_URL || defaultUrl).replace(/\/+$/, '')

    if (clientSecret && clientId) {
      this.clientId = clientId
      this.clientSecret = clientSecret
    } else {
      throw new Error('Missing authorization for API communication')
    }

    this.defaultHeaders = {
      'User-Agent': `PluggyNode/${pluggyNodeVersion} node.js/${process.version.replace(
        'v',
        ''
      )} Got/${gotVersion}`,
      'Content-Type': 'application/json',
    }
  }

  private getServiceInstance(): Got {
    if (!this.serviceInstance) {
      const apiOrigin = new URL(this.baseUrl).origin
      this.serviceInstance = got.extend({
        ...(this.clientCertificate && {
          https: {
            certificate: this.clientCertificate.cert,
            key: this.clientCertificate.key,
            passphrase: this.clientCertificate.passphrase,
          },
        }),
        headers: this.defaultHeaders,
        responseType: 'json',
        parseJson: deserializeJSONWithDates,
        timeout: _30_SECONDS,
        retry: {
          limit: 2,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
          statusCodes: [429],
          calculateDelay: retryDelay,
        },
        hooks: {
          // got keeps custom headers such as X-API-KEY and JSON bodies across redirects, even to
          // another host or from HTTPS to HTTP, so credentials must not follow one off the API.
          beforeRedirect: [
            options => {
              if (options.url.origin !== apiOrigin) {
                throw new Error(
                  '[Pluggy SDK] Refusing to follow a redirect away from the configured API origin'
                )
              }
            },
          ],
        },
      })
    }
    return this.serviceInstance
  }

  protected async getApiKey(): Promise<string> {
    if (this.apiKey && !this.isJwtExpired(this.apiKey)) {
      return this.apiKey
    }

    const response = await this.getServiceInstance().post<{ apiKey: string }>(
      `${this.baseUrl}/auth`,
      {
        json: {
          clientId: this.clientId,
          clientSecret: this.clientSecret,
          nonExpiring: false,
        },
        responseType: 'json',
        // Exchanging credentials only mints a key, so it is safe to retry on a network error.
        retry: { calculateDelay: ({ computedValue }) => computedValue },
      }
    )

    this.apiKey = response.body.apiKey
    return this.apiKey
  }

  protected async createGetRequest<T>(endpoint: string, params?: QueryParameters): Promise<T> {
    assertSafeEndpoint(endpoint)
    const url = `${this.baseUrl}/${endpoint}${this.mapToQueryString(params)}`

    try {
      // Inside the try so a failed POST /auth (e.g. a 403 CLIENT_IP_NOT_ALLOWED) rejects with the
      // API error body, like any other request, instead of a raw HTTPError.
      const apiKey = await this.getApiKey()
      const { statusCode, body } = await this.getServiceInstance()<T>(url, {
        headers: {
          ...this.defaultHeaders,
          'X-API-KEY': apiKey,
        },
        responseType: 'json',
        parseJson: deserializeJSONWithDates,
      })

      if (statusCode < 200 || statusCode >= 300) {
        return Promise.reject(body)
      }

      return body
    } catch (error) {
      if (error instanceof HTTPError) {
        console.error(`[Pluggy SDK] HTTP request failed: ${error.message || ''}`)
        return Promise.reject(error.response.body)
      }
      return Promise.reject(error)
    }
  }

  protected createPostRequest<T>(
    endpoint: string,
    params?: QueryParameters,
    body?: Record<string, unknown>
  ): Promise<T> {
    return this.createMutationRequest('post', endpoint, params, body)
  }

  protected createPutRequest<T>(
    endpoint: string,
    params?: QueryParameters,
    body?: Record<string, unknown>
  ): Promise<T> {
    return this.createMutationRequest('put', endpoint, params, body)
  }

  protected createPatchRequest<T>(
    endpoint: string,
    params?: QueryParameters,
    body?: Record<string, unknown>
  ): Promise<T> {
    return this.createMutationRequest('patch', endpoint, params, body)
  }

  protected createDeleteRequest<T>(
    endpoint: string,
    params?: QueryParameters,
    body?: Record<string, unknown>
  ): Promise<T> {
    return this.createMutationRequest('delete', endpoint, params, body)
  }

  protected async createMutationRequest<T>(
    method: Method,
    endpoint: string,
    params?: QueryParameters,
    body?: Record<string, unknown>
  ): Promise<T> {
    assertSafeEndpoint(endpoint)
    const url = `${this.baseUrl}/${endpoint}${this.mapToQueryString(params)}`
    if (body) {
      Object.keys(body).forEach(key => (body[key] === undefined ? delete body[key] : {}))
    }

    try {
      // See createGetRequest: a failed POST /auth rejects with the API error body.
      const apiKey = await this.getApiKey()
      const { statusCode, body: responseBody } = await this.getServiceInstance()<T>(url, {
        method,
        headers: {
          ...this.defaultHeaders,
          'X-API-KEY': apiKey,
        },
        json: body,
      })

      if (statusCode < 200 || statusCode >= 300) {
        return Promise.reject(responseBody)
      }

      return responseBody
    } catch (error) {
      if (error instanceof HTTPError) {
        console.error(`[Pluggy SDK] HTTP request failed: ${error.message || ''}`)
        return Promise.reject(error.response.body)
      }
      return Promise.reject(error)
    }
  }

  protected mapToQueryString(params: QueryParameters): string {
    if (!params) {
      return ''
    }

    // Values must be URL-encoded: cursors are base64 and carry '+', '/' and '=', and an unencoded
    // '+' reaches the server as a space. Array items are encoded one by one and joined with a
    // literal comma, which is how the API expects list params such as `ids`.
    const encode = (value: number | string | boolean): string => encodeURIComponent(String(value))
    const query = Object.keys(params)
      .filter(key => params[key] !== undefined && params[key] !== null)
      .map(key => {
        const value = params[key]
        const encoded = Array.isArray(value) ? value.map(encode).join(',') : encode(value)
        return `${encodeURIComponent(key)}=${encoded}`
      })
      .join('&')
    return `?${query}`
  }

  /**
   * Checks an id before it goes into an endpoint path. `assertSafeEndpoint` sees the whole
   * endpoint, so it cannot tell whether a `/` came from the path template or from an id. An id
   * holding one would reach another route under the same prefix.
   */
  protected pathId(id: string | number, reserved: readonly string[] = []): string {
    const value = String(id)
    // Lowercased: the API matches routes case-insensitively, so `Institutions` hits the same route.
    if (value.includes('/') || reserved.includes(value.toLowerCase())) {
      throw new TypeError('Invalid resource id')
    }
    return value
  }

  /**
   * `pathId` for resources whose ids are numeric (categories, connectors). The API serves other
   * routes under the same prefix (`categories/rules`, `connectors/unavailable`), so a non-numeric
   * id would fetch a different resource instead of failing.
   */
  protected numericPathId(id: string | number): string {
    const value = String(id)
    if (!/^\d+$/.test(value)) {
      throw new TypeError('Invalid resource id')
    }
    return value
  }

  protected isJwtExpired(token: string): boolean {
    const decoded = jwt.decode(token, { complete: true })
    // Pluggy auth tokens always carry a JSON payload with `exp`. The
    // `string | JwtPayload` union surfaced by @types/jsonwebtoken@9 is
    // not reachable for tokens minted by the Pluggy API, so narrow it
    // explicitly to keep the previous (pre-v9-types) behaviour.
    const payload = decoded.payload as jwt.JwtPayload
    return payload.exp <= Math.floor(Date.now() / 1000)
  }
}
