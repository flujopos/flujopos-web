import { leerSesion, json } from '../../_auth.js'

export async function onRequestGet({ request, env }) {
  const s = await leerSesion(request, env.SECRETO)
  if (!s || s.rol !== 'superadmin') return json({ error: 'No autorizado' }, 403)
  const { results } = await env.DB.prepare('SELECT * FROM leads ORDER BY id DESC LIMIT 100').all()
  return json({ leads: results })
}

export async function onRequestPut({ request, env }) {
  const s = await leerSesion(request, env.SECRETO)
  if (!s || s.rol !== 'superadmin') return json({ error: 'No autorizado' }, 403)
  const { id, estado } = await request.json().catch(() => ({}))
  if (!id || !estado) return json({ error: 'Faltan datos' }, 400)
  await env.DB.prepare('UPDATE leads SET estado = ? WHERE id = ?').bind(estado, id).run()
  return json({ ok: true })
}
