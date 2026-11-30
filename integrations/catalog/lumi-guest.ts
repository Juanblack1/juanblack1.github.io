import type { FavoriteKind, ProgressRecord, SessionPayload } from '@/types'

const key = 'portfolio.lumikids.visitante.v1'
const profile = {
  id: 'visitante',
  name: 'Visitante',
  role: 'child' as const,
  ageRange: 'Livre',
  avatar: '🦊',
}
function session(): SessionPayload {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}')
    return {
      user: profile,
      favorites: saved.favorites || [],
      progress: saved.progress || [],
    }
  } catch {
    return { user: profile, favorites: [], progress: [] }
  }
}
function save(value: SessionPayload) {
  localStorage.setItem(
    key,
    JSON.stringify({ favorites: value.favorites, progress: value.progress }),
  )
  return value
}
export const getSession = async () => session()
export const login = getSession
export const logout = async () => {
  localStorage.removeItem(key)
  location.reload()
}
const data = async (name: string) => {
  const response = await fetch(
    import.meta.env.BASE_URL + 'data/' + name + '.json',
  )
  if (!response.ok) throw new Error('O catálogo não carregou.')
  return response.json()
}
export const getCatalog = () => data('catalog')
export const getStories = () => data('stories')
export const getPrintables = () => data('printables')
export const getGames = () => data('games')
export const getChildActivity = async () => ({ ...session(), child: profile })
export async function toggleFavorite(item: {
  itemKind: FavoriteKind
  itemSlug: string
}) {
  const value = session()
  const match = (f: typeof item) =>
    f.itemKind === item.itemKind && f.itemSlug === item.itemSlug
  value.favorites = value.favorites.some(match)
    ? value.favorites.filter((f) => !match(f))
    : [...value.favorites, item]
  return save(value)
}
export async function saveProgress(
  input: ProgressRecord & { attemptDelta?: number; successDelta?: number },
) {
  const value = session()
  const match = (p: ProgressRecord) =>
    p.itemKind === input.itemKind && p.itemSlug === input.itemSlug
  const prior = value.progress.find(match)
  const now = new Date().toISOString()
  const row = {
    ...prior,
    ...input,
    updatedAt: now,
    startedAt: prior?.startedAt || now,
    completedAt: input.status === 'completed' ? now : prior?.completedAt,
    bestScore: Math.max(prior?.bestScore || 0, input.score),
    lastScore: input.score,
    attemptCount: (prior?.attemptCount || 0) + (input.attemptDelta || 0),
    successCount: (prior?.successCount || 0) + (input.successDelta || 0),
  }
  value.progress = [...value.progress.filter((p) => !match(p)), row]
  return save(value)
}
