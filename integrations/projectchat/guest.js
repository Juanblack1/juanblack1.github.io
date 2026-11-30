const store = 'projectchat.guest.v1'
let session
async function parse(response) {
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Serviço indisponível')
  return data
}
export async function enter() {
  const invite = location.hash.match(/^#join=([a-f0-9]{64})\.([a-f0-9-]{36})$/)
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(store) || 'null')
  } catch {}
  if (saved && (!invite || saved.room === invite[1])) {
    session = saved
    const r = await fetch('/guest/' + saved.room + '/profile', {
      headers: { Authorization: 'Bearer ' + saved.key },
    })
    if (r.ok) {
      if (invite) history.replaceState(null, '', location.pathname)
      return r.json()
    }
    if (![403, 410].includes(r.status))
      throw new Error('Não foi possível recuperar sua sala.')
  }
  if (invite) {
    session = {
      ...(await parse(
        await fetch('/guest/' + invite[1] + '/join', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + invite[2] },
        }),
      )),
      room: invite[1],
    }
  } else session = await parse(await fetch('/guest/new', { method: 'POST' }))
  try {
    localStorage.setItem(store, JSON.stringify(session))
    if (invite) history.replaceState(null, '', location.pathname)
  } catch {}
  return call('profile')
}
export const inviteLink = () =>
  session?.invite
    ? 'https://juanblack1.github.io/#projeto/projectchat/convite/' +
      session.room +
      '.' +
      session.invite
    : ''
export function leave() {
  localStorage.removeItem(store)
  location.replace('/')
}
async function call(op, body) {
  return parse(
    await fetch('/guest/' + session.room + '/' + op, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: 'Bearer ' + session.key,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )
}
export const getContacts = async () => [await call('contact')]
export const getContactsWithPreviews = getContacts
export const getConversationMessages = () => call('messages')
export const markConversationRead = () => call('read', {})
export const sendMessage = ({ message, type = 'text' }) =>
  call('messages', { message, type })
export const updateProfile = (_, profile) => call('profile', profile)
export const updateLastSeen = () => {}
export const subscribeToProfiles = () => () => {}
export const subscribeToUserMessages = () => () => {}
export const isProfileOnline = () => false
export const mapProfileToUser = (p) => p
export const ensureProfile = () => call('profile')
export function watchMessages(after, onMessage) {
  let active = true,
    timer
  async function tick() {
    try {
      if (!document.hidden) {
        const rows = await call('messages?after=' + after)
        if (active) {
          for (const row of rows) {
            after = row.id
            onMessage(row)
          }
          if (rows.length) await markConversationRead()
        }
      }
    } catch {
    } finally {
      if (active) timer = setTimeout(tick, 2000)
    }
  }
  timer = setTimeout(tick, 600)
  return () => {
    active = false
    clearTimeout(timer)
  }
}
