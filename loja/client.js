const API = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? 'http://127.0.0.1:4179/portfolio/loja-lab/'
  : 'https://api.vjhtech.com.br/portfolio/loja-lab/'
const prefix = 'orbita.supply.1.'
const cache = new Map()
export function read(key) {
  try {
    return localStorage.getItem(prefix + key) ?? cache.get(key)
  } catch {
    return cache.get(key)
  }
}
export function save(key, value) {
  cache.set(key, value)
  try {
    localStorage.setItem(prefix + key, value)
  } catch {}
}
export async function request(route, body, auth) {
  const headers = {}
  if (auth) headers.Authorization = 'Bearer ' + auth
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetch(API + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(route === 'merchant-ai' ? 96000 : 52000),
      credentials: 'omit',
    })
  } catch {
    throw Error(
      'Não foi possível confirmar a resposta do servidor. Confira a conexão e tente de novo.',
    )
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = Error(
      data.error || 'O serviço está indisponível. Tente novamente.',
    )
    error.status = response.status
    throw error
  }
  return data
}

export async function visitorState() {
  async function open() {
    const token = read('visitor')
    if (token) {
      try {
        return {
          token,
          state: await request('state', undefined, token),
          renewed: false,
        }
      } catch (e) {
        if (e.status !== 401) throw e
      }
    }
    const state = await request('session', {}, '')
    save('visitor', state.token)
    return { token: state.token, state, renewed: Boolean(token) }
  }
  return navigator.locks
    ? navigator.locks.request('orbita-visitor', open)
    : open()
}
export function ink(color) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.179
    ? '#101811'
    : '#ffffff'
}
