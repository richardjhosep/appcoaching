import { useAuthStore } from '../stores/auth'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
}

async function handleJsonResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T
  }

  const data: unknown = await res.json().catch(() => null)

  // 413 llega de nginx (página HTML, sin JSON) o de multer ("File too large", en inglés):
  // en ambos casos el mensaje útil es el mismo.
  if (res.status === 413) {
    throw new ApiError(413, 'El archivo es demasiado grande. El máximo permitido es 20 MB.')
  }

  if (!res.ok) {
    const body = data as { message?: string | string[]; fieldErrors?: Record<string, string> } | null
    const message = body?.message
    const text = Array.isArray(message) ? message.join(', ') : (message ?? res.statusText)
    throw new ApiError(res.status, text, body?.fieldErrors)
  }

  return data as T
}

async function handleBlobResponse(res: Response): Promise<Blob> {
  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null)
    const message = (data as { message?: string | string[] } | null)?.message
    const text = Array.isArray(message) ? message.join(', ') : (message ?? res.statusText)
    throw new ApiError(res.status, text)
  }
  return res.blob()
}

async function rawFetch<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })
  return handleJsonResponse<T>(res)
}

async function rawUpload<T>(
  path: string,
  formData: FormData,
  token: string | null,
  method: 'POST' | 'PUT' | 'PATCH',
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: formData,
  })
  return handleJsonResponse<T>(res)
}

async function rawDownload(path: string, token: string | null): Promise<Blob> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  return handleBlobResponse(res)
}

// Ejecuta una petición con el access token; ante un 401 renueva la sesión una vez y reintenta.
// Si no se puede renovar, la sesión venció en pleno uso (p. ej. con un modal abierto): se cierra y
// se lleva al login con aviso, en vez de dejar la pantalla fallando sin explicación. Si había sesión
// se mira ANTES de renovar, porque una renovación fallida ya la borra. En "Ver como", logout vuelve
// a la sesión propia del superadmin, así que no se redirige. El router se importa acá para evitar
// el ciclo router → store → client.
async function conSesion<T>(intento: (token: string | null) => Promise<T>): Promise<T> {
  const auth = useAuthStore()
  try {
    return await intento(auth.accessToken)
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) {
      throw err
    }
    const avisar = auth.isAuthenticated && !auth.verComoOriginal
    if (auth.refreshToken && (await auth.refresh())) {
      return intento(auth.accessToken)
    }
    await auth.logout()
    if (avisar) {
      const { router } = await import('../router')
      await router.push({ name: 'login', query: { expirada: '1' } })
    }
    throw err
  }
}

export function publicRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return rawFetch<T>(path, options, null)
}

export function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return conSesion((token) => rawFetch<T>(path, options, token))
}

export function apiUpload<T>(
  path: string,
  formData: FormData,
  method: 'POST' | 'PUT' | 'PATCH' = 'POST',
): Promise<T> {
  return conSesion((token) => rawUpload<T>(path, formData, token, method))
}

export function apiDownload(path: string): Promise<Blob> {
  return conSesion((token) => rawDownload(path, token))
}
