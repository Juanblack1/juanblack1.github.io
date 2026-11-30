import { DurableObject } from 'cloudflare:workers'

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const ttl = 86400000
const token = () => crypto.randomUUID()
export class GuestRoom extends DurableObject {
  async fetch(req) {
    const db = this.ctx.storage,
      sql = db.sql,
      op = new URL(req.url).pathname.split('/').pop()
    let room = await db.get('room')
    if (op === 'new' && req.method === 'POST' && !room) {
      room = {
        owner: token(),
        invite: token(),
        peer: null,
        names: ['Visitante', 'Pessoa convidada'],
        about: ['', ''],
        created: Date.now(),
      }
      sql.exec(
        'CREATE TABLE messages (n INTEGER PRIMARY KEY, sender INTEGER, type TEXT, body TEXT, at TEXT, seen INTEGER DEFAULT 0)',
      )
      await db.put('room', room)
      await db.setAlarm(room.created + ttl)
      return json({ key: room.owner, invite: room.invite, slot: 1 })
    }
    if (!room || Date.now() > room.created + ttl)
      return json({ error: 'Sala expirada' }, 410)
    const key = req.headers.get('Authorization')?.slice(7)
    if (op === 'join' && req.method === 'POST') {
      if (!room.invite || key !== room.invite)
        return json({ error: 'Convite já utilizado ou inválido' }, 403)
      room.peer = token()
      room.invite = null
      room.names[1] = 'Visitante convidado'
      await db.put('room', room)
      return json({ key: room.peer, slot: 2 })
    }
    const who = key && key === room.owner ? 1 : key && key === room.peer ? 2 : 0
    if (!who) return json({ error: 'Sessão inválida' }, 403)
    const other = 3 - who
    const profile = (id) => ({
      id,
      name: room.names[id - 1],
      about: room.about[id - 1],
      profilePicture: room.images?.[id - 1] || '/default_avatar.png',
      profileImage: room.images?.[id - 1] || '/default_avatar.png',
      email: '',
      status: room.about[id - 1],
    })
    if (op === 'profile' && req.method === 'GET') return json(profile(who))
    if (op === 'profile' && req.method === 'POST') {
      const v = await req.json()
      const img = v.profileImage
      if (
        img &&
        !(
          img === '/default_avatar.png' ||
          /^\/avatars\/\d+\.png$/.test(img) ||
          (/^data:image\/(?:png|jpeg|webp);base64,/.test(img) &&
            img.length < 45000)
        )
      )
        return json(
          { error: 'Escolha um avatar da galeria ou uma imagem menor.' },
          400,
        )
      room.images ||= [null, null]
      room.images[who - 1] = img || null
      room.names[who - 1] = String(v.name || 'Visitante').slice(0, 65)
      room.about[who - 1] = String(v.status || '').slice(0, 150)
      await db.put('room', room)
      return json(profile(who))
    }
    if (op === 'contact') {
      const m = sql
        .exec(
          'SELECT sender,type,substr(body,1,90) as preview,at FROM messages ORDER BY n DESC LIMIT 1',
        )
        .toArray()[0]
      return json({
        ...profile(other),
        message:
          m?.type === 'text' ? m.preview : 'Conversa privada por convite',
        type: m?.type,
        senderId: m?.sender,
        createdAt: m?.at,
      })
    }
    const map = (m) => ({
      id: m.n,
      senderId: m.sender,
      recieverId: 3 - m.sender,
      type: m.type,
      message: m.body,
      createdAt: m.at,
      messageStatus: m.seen ? 'read' : 'sent',
    })
    if (op === 'messages' && req.method === 'POST') {
      const { message, type = 'text' } = await req.json()
      const valid =
        typeof message === 'string' &&
        (type === 'text'
          ? message.trim() && message.length <= 12000
          : type === 'image'
            ? /^data:image\/(png|jpeg|webp|gif);base64,/.test(message)
            : type === 'audio' && /^data:audio\/[a-z0-9.+=;-]+,/.test(message))
      if (!valid || message.length > 900000)
        return json({ error: 'Tipo ou tamanho inválido' }, 400)
      if (
        sql.exec('SELECT count(*) AS n FROM messages').one().n >= 150 ||
        sql
          .exec('SELECT coalesce(sum(length(body)),0) AS size FROM messages')
          .one().size +
          message.length >
          4000000
      )
        return json({ error: 'Limite da sala atingido' }, 429)
      const row = sql
        .exec(
          'INSERT INTO messages(sender,type,body,at) VALUES(?,?,?,?) RETURNING *',
          who,
          type,
          message,
          new Date().toISOString(),
        )
        .one()
      return json(map(row), 201)
    }
    if (op === 'messages' && req.method === 'GET') {
      const after = Number(new URL(req.url).searchParams.get('after') || 0)
      return json(
        sql
          .exec(
            'SELECT * FROM messages WHERE n>? ORDER BY n',
            Number.isSafeInteger(after) ? after : 0,
          )
          .toArray()
          .map(map),
      )
    }
    if (op === 'read' && req.method === 'POST') {
      sql.exec('UPDATE messages SET seen=1 WHERE sender=? AND seen=0', other)
      return json({ ok: true })
    }
    return json({ error: 'Operação indisponível' }, 404)
  }
  async alarm() {
    await this.ctx.storage.deleteAll()
  }
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url)
    if (!u.pathname.startsWith('/guest/')) return env.ASSETS.fetch(req)
    if (req.method === 'POST' && req.headers.get('Origin') !== u.origin)
      return json({ error: 'Origem inválida' }, 403)
    if (Number(req.headers.get('Content-Length') || 0) > 1100000)
      return json({ error: 'Arquivo muito grande' }, 413)
    if (u.pathname === '/guest/new' && req.method === 'POST') {
      const { success } = await env.LIMIT.limit({
        key: req.headers.get('cf-connecting-ip') || 'guest',
      })
      if (!success) return json({ error: 'Aguarde um minuto' }, 429)
      const id = env.ROOM.newUniqueId()
      const res = await env.ROOM.get(id).fetch(req)
      return json({ ...(await res.json()), room: id.toString() }, 201)
    }
    const match = u.pathname.match(
      /^\/guest\/([a-f0-9]{64})\/(join|messages|profile|contact|read)$/,
    )
    if (!match) return json({ error: 'Sala inválida' }, 404)
    try {
      return await env.ROOM.get(env.ROOM.idFromString(match[1])).fetch(req)
    } catch {
      return json({ error: 'Pedido inválido' }, 400)
    }
  },
}
