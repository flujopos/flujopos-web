import { json } from '../_auth.js'

export async function onRequestPost({ request, env }) {
  const { nombre, whatsapp, interes, conversacion } = await request.json().catch(() => ({}))
  if (!conversacion) return json({ error: 'Sin datos' }, 400)

  await env.DB.prepare(
    'INSERT INTO leads (nombre, whatsapp, interes, conversacion) VALUES (?, ?, ?, ?)'
  ).bind(nombre || null, whatsapp || null, interes || null, conversacion).run()

  return json({ ok: true })
}
