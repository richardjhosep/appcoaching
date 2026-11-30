import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '../stores/auth'

const push = vi.fn()
vi.mock('../router', () => ({ router: { push } }))

import { apiRequest, apiUpload, ApiError } from './client'

function respuesta401() {
  return new Response(JSON.stringify({ message: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('sesión expirada en pleno uso', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    push.mockReset()
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(respuesta401())))
  })
  afterEach(() => vi.unstubAllGlobals())

  function conSesion() {
    const auth = useAuthStore()
    auth.accessToken = 'vencido'
    auth.refreshToken = 'invalido'
    auth.user = { id: 'u1', email: 'coach@test.com', role: 'coach' } as never
    return auth
  }

  it('al fallar la renovación cierra la sesión y lleva al login con aviso', async () => {
    const auth = conSesion()
    await expect(apiUpload('/recursos', new FormData())).rejects.toBeInstanceOf(ApiError)
    expect(auth.accessToken).toBeNull()
    expect(push).toHaveBeenCalledWith({ name: 'login', query: { expirada: '1' } })
  })

  it('sin sesión iniciada no redirige (ya está fuera)', async () => {
    await expect(apiRequest('/auth/me')).rejects.toBeInstanceOf(ApiError)
    expect(push).not.toHaveBeenCalled()
  })

  it('en "Ver como" vuelve a la sesión propia sin pasar por el login', async () => {
    const auth = conSesion()
    auth.refreshToken = null // "Ver como" no tiene refresh token propio
    auth.verComoOriginal = { accessToken: 'a', refreshToken: 'r' } as never
    auth.salirVerComo = vi.fn().mockResolvedValue(undefined)
    await expect(apiRequest('/x')).rejects.toBeInstanceOf(ApiError)
    expect(auth.salirVerComo).toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })
})
