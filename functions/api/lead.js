import { json } from '../_auth.js'

const ESTADOS_PERMITIDOS = ['nuevo', 'quiere_comprar']

export async function onRequestPost({ request, env }) {
  const { nombre, whatsapp, email, interes, conversacion, estado } = await request.json().catch(() => ({}))
  if (!conversacion) return json({ error: 'Sin datos' }, 400)

  const estadoFinal = ESTADOS_PERMITIDOS.includes(estado) ? estado : 'nuevo'

  await env.DB.prepare(
    'INSERT INTO leads (nombre, whatsapp, email, interes, conversacion, estado) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(nombre || null, whatsapp || null, email || null, interes || null, conversacion, estadoFinal).run()

  return json({ ok: true })
}
