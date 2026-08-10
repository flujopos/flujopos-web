// FlujoPOS Portal · Envío de correo vía el relay propio en Google Apps Script
// (Gmail de flujopos@gmail.com — sin servicios de terceros)

export async function enviarCorreo(env, { para, asunto, cuerpo }) {
  if (!env.GMAIL_RELAY_URL || !env.GMAIL_RELAY_SECRET) {
    return { ok: false, error: 'Relay de correo no configurado' }
  }
  try {
    const r = await fetch(env.GMAIL_RELAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secreto: env.GMAIL_RELAY_SECRET, para, asunto, cuerpo })
    })
    const d = await r.json().catch(() => ({}))
    if (!d.ok) return { ok: false, error: d.error || 'El relay no confirmó el envío' }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}
