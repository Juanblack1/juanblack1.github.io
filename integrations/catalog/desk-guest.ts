import { TicketRepository } from './domain/ticketRepository'
import {
  serviceDeskGroups,
  slaPolicies,
  openingTemplates,
  knowledgeArticles,
} from './domain/serviceDeskCatalog'
import { assessTicketIntakeQuality } from './ai/agents/IntakeQualityAgent'
import { fallbackTriage } from './ai/agents/fallback'

const key = 'portfolio.servicedesk.visitante.v1'
const storage = JSON.parse(localStorage.getItem(key) || '{}')
const repo = new TicketRepository(storage.tickets || [])
const user = {
  id: 'visitante',
  email: 'visitante@example.invalid',
  name: 'Visitante',
  role: 'requester',
  entityId: 'portfolio',
  entityName: 'Portfólio',
  groupIds: [],
  permissions: ['tickets.open', 'tickets.read'],
  active: true,
  ...storage.profile,
}
async function persist() {
  localStorage.setItem(
    key,
    JSON.stringify({
      tickets: await repo.list(),
      profile: { name: user.name },
    }),
  )
}
export async function guestRequest(path: string, init: RequestInit = {}) {
  const body = init.body ? JSON.parse(String(init.body)) : {}
  if (path === '/auth/me' || path === '/auth/login') return { user }
  if (path === '/auth/logout') {
    localStorage.removeItem(key)
    location.reload()
    return
  }
  if (path === '/users/me') {
    user.name = String(body.name || user.name)
    await persist()
    return { user }
  }
  if (path === '/catalog/service-desk')
    return {
      currentUser: user,
      users: [user],
      groups: serviceDeskGroups,
      slaPolicies,
      openingTemplates,
      knowledgeArticles,
    }
  if (path === '/agents/traces' || path === '/agents/runs') return []
  if (path === '/agents/evals') return null
  if (path === '/tickets' && !init.method) return repo.list()
  if (path === '/tickets/intake-assessment' || path === '/tickets') {
    const input = {
      ...body,
      requesterEmail: user.email,
      entityId: user.entityId,
      entityName: user.entityName,
      requestSource: 'portal',
    }
    const triage = fallbackTriage(input)
    const assessment = assessTicketIntakeQuality({
      input,
      triage,
      sources: [],
      existingTickets: await repo.list(),
    })
    if (path.endsWith('intake-assessment')) return assessment
    if (!assessment.shouldCreate)
      throw new Error(assessment.blockedReason || assessment.summary)
    const ticket = await repo.create({
      ...input,
      ...assessment.suggestedFields,
    })
    const result = await repo.update(ticket.id, {
      category: triage.category,
      tags: triage.tags,
      status: 'open',
    })
    await persist()
    return result
  }
  const id = path.match(/^\/tickets\/([^/]+)\/followups$/)?.[1]
  if (id) {
    const ticket = await repo.findById(id)
    if (!ticket) throw new Error('Chamado não encontrado.')
    const entry = {
      id: crypto.randomUUID(),
      authorId: user.id,
      authorName: user.name,
      visibility: 'public',
      message: body.message,
      createdAt: new Date().toISOString(),
    }
    const result = await repo.update(id, {
      followups: [...ticket.followups, entry],
    })
    await persist()
    return result
  }
  throw new Error('Ação disponível apenas para a equipe de atendimento.')
}
