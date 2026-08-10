import { json } from '../_auth.js'

export async function onRequestPost({ request, env }) {
  const { nombre, whatsapp, interes, conversacion } = await request.json().catch(() => ({}))
  if (!conversacion) return json({ error: 'Sin datos' }, 400)

  await env.DB.prepare(
    'INSERT INTO leads (nombre, whatsapp, interes, conversacion) VALUES (?, ?, ?, ?)'
  ).bind(nombre || null, whatsapp || null, interes || null, conversacion).run()

  // Aviso al WhatsApp de Derly vía CallMeBot (si está configurado)
  if (env.CALLMEBOT_KEY && env.WSP_ADMIN) {
    const texto = `FlujoPOS - Nuevo interesado:\nNombre: ${nombre || '-'}\nWhatsApp: ${whatsapp || '-'}\nInterés: ${interes || '-'}`
    const url = `https://api.callmebot.com/whatsapp.php?phone=${env.WSP_ADMIN}&text=${encodeURIComponent(texto)}&apikey=${env.CALLMEBOT_KEY}`
    try { await fetch(url) } catch {}
  }
  return json({ ok: true })
}
