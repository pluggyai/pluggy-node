import nock from 'nock'

// nock patches the `http` module of the whole process, which Jest shares between test files.
// Without this, `disableNetConnect()` from one file blocks the requests of the next one.
afterAll(() => {
  nock.restore()
})
