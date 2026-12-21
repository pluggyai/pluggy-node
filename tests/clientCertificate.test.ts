import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as https from 'https'
import { AddressInfo } from 'net'
import * as os from 'os'
import * as path from 'path'
import { TLSSocket } from 'tls'
import nock from 'nock'
import { MOCK_API_KEY } from './utils'
import { PluggyClient } from '../src/client'

type SeenRequest = { route: string; fingerprint?: string }
type KeyPair = { cert: Buffer; key: Buffer }

const PASSPHRASE = 'dummy-passphrase'
const credentials = { clientId: 'dummy-id', clientSecret: 'dummy-secret' }

/** Self-signed pair made on the spot, so no private key lives in the repository. */
function createKeyPair(dir: string, name: string): KeyPair {
  const config = path.join(dir, `${name}.cnf`)
  const key = path.join(dir, `${name}.key`)
  const cert = path.join(dir, `${name}.crt`)
  fs.writeFileSync(
    config,
    `[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=${name}\n[ext]\nsubjectAltName=DNS:localhost\n`
  )
  execFileSync(
    'openssl',
    // prettier-ignore
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-config', config, '-keyout', key, '-out', cert],
    { stdio: 'pipe' }
  )
  return { cert: fs.readFileSync(cert), key: fs.readFileSync(key) }
}

describe('client certificate', () => {
  const originalEnv = process.env.PLUGGY_API_URL
  const originalCa = https.globalAgent.options.ca
  let dir: string
  let client: KeyPair
  let encryptedKey: Buffer
  let server: https.Server
  let baseUrl: string
  let seen: SeenRequest[]

  beforeAll(async () => {
    // These tests need a real TLS handshake, so nock must not intercept the requests.
    nock.restore()

    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pluggy-sdk-mtls-'))
    const serverPair = createKeyPair(dir, 'localhost')
    client = createKeyPair(dir, 'client')
    encryptedKey = execFileSync(
      'openssl',
      // prettier-ignore
      ['rsa', '-aes256', '-in', path.join(dir, 'client.key'), '-passout', `pass:${PASSPHRASE}`],
      { stdio: 'pipe' }
    )

    // Asks for a certificate without validating its issuer, like the Pluggy load balancer.
    server = https.createServer(
      { ...serverPair, requestCert: true, rejectUnauthorized: false },
      (request, response) => {
        const { fingerprint256 } = (request.socket as TLSSocket).getPeerCertificate()
        seen.push({ route: `${request.method} ${request.url}`, fingerprint: fingerprint256 })
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(request.url === '/auth' ? { apiKey: MOCK_API_KEY } : {}))
      }
    )
    await new Promise<void>(resolve => server.listen(0, 'localhost', () => resolve()))
    baseUrl = `https://localhost:${(server.address() as AddressInfo).port}`
    https.globalAgent.options.ca = serverPair.cert
  })

  afterAll(async () => {
    https.globalAgent.options.ca = originalCa
    await new Promise(resolve => server.close(resolve))
    fs.rmSync(dir, { recursive: true, force: true })
  })

  beforeEach(() => {
    seen = []
  })

  afterEach(() => {
    process.env.PLUGGY_API_URL = originalEnv
  })

  const fingerprintOf = (): string =>
    execFileSync(
      'openssl',
      ['x509', '-in', path.join(dir, 'client.crt'), '-noout', '-fingerprint', '-sha256'],
      { encoding: 'utf8' }
    )
      .trim()
      .split('=')[1]

  it('is presented on POST /auth and on the requests that follow', async () => {
    await new PluggyClient({
      ...credentials,
      baseUrl,
      clientCertificate: client,
    }).fetchConnector(1)

    const fingerprint = fingerprintOf()
    expect(seen).toEqual([
      { route: 'POST /auth', fingerprint },
      { route: 'GET /connectors/1', fingerprint },
    ])
  })

  it('is presented by the payments client too', async () => {
    await new PluggyClient({
      ...credentials,
      baseUrl,
      clientCertificate: client,
    }).payments.fetchPaymentRequest('dummy-request')

    const fingerprint = fingerprintOf()
    expect(seen).toEqual([
      { route: 'POST /auth', fingerprint },
      { route: 'GET /payments/requests/dummy-request', fingerprint },
    ])
  })

  it('accepts an encrypted private key with its passphrase', async () => {
    await new PluggyClient({
      ...credentials,
      baseUrl,
      clientCertificate: { cert: client.cert, key: encryptedKey, passphrase: PASSPHRASE },
    }).fetchConnector(1)

    expect(seen.map(({ fingerprint }) => fingerprint)).toEqual([fingerprintOf(), fingerprintOf()])
  })

  it('sends no certificate when none is configured', async () => {
    await new PluggyClient({ ...credentials, baseUrl }).fetchConnector(1)

    expect(seen).toEqual([
      { route: 'POST /auth', fingerprint: undefined },
      { route: 'GET /connectors/1', fingerprint: undefined },
    ])
  })

  it.each([
    ['the mTLS host', true, 'https://matls-api.pluggy.ai'],
    ['the usual host', false, 'https://api.pluggy.ai'],
  ])('defaults to %s when no base URL is set', (_label, withCertificate, expected) => {
    delete process.env.PLUGGY_API_URL
    class ExposedClient extends PluggyClient {
      url = this.baseUrl
    }

    const params = withCertificate ? { ...credentials, clientCertificate: client } : credentials

    expect(new ExposedClient(params).url).toBe(expected)
  })

  it.each([
    ['cert', { cert: '', key: 'dummy-key' }],
    ['key', { cert: 'dummy-cert', key: undefined }],
  ])('throws when %s is missing', (_label, clientCertificate) => {
    expect(() => new PluggyClient({ ...credentials, clientCertificate })).toThrow(
      'clientCertificate requires both cert and key'
    )
  })
})
