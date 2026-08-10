import { leerSesion, sha256hex, json } from '../../_auth.js'
import { enviarCorreo } from '../../_mail.js'

function passwordAleatoria() {
  const alfabeto = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789' // sin 0/O/1/l/I para evitar confusión
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join('')
}

function usuarioSugerido(nombre) {
  const base = (nombre || 'cliente').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // quita tildes
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const sufijo = Math.floor(100 + Math.random() * 900)
  return (base || 'cliente') + '-' + sufijo
}

export async function onRequestPost({ request, env }) {
  const s = await leerSesion(request, env.SECRETO)
  if (!s || s.rol !== 'superadmin') return json({ error: 'No autorizado' }, 403)

  const { leadId } = await request.json().catch(() => ({}))
  if (!leadId) return json({ error: 'Falta leadId' }, 400)

  const lead = await env.DB.prepare('SELECT * FROM leads WHERE id = ?').bind(leadId).first()
  if (!lead) return json({ error: 'No se encontró ese interesado' }, 404)
  if (!lead.email) return json({ error: 'Este interesado no dejó correo, no se le puede mandar acceso' }, 400)
  if (lead.estado === 'vendido') return json({ error: 'Ya se le creó acceso antes' }, 409)

  const usuario = usuarioSugerido(lead.nombre)
  const password = passwordAleatoria()
  const salt = crypto.randomUUID()
  const hash = await sha256hex(salt + password)

  try {
    await env.DB.prepare(
      'INSERT INTO usuarios (usuario, nombre, negocio, whatsapp, pass_salt, pass_hash, rol) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(usuario, lead.nombre || usuario, null, lead.whatsapp || null, salt, hash, 'cliente').run()
  } catch (e) {
    return json({ error: 'No se pudo crear el usuario (¿nombre repetido?)' }, 409)
  }

  const asunto = 'Tu acceso a FlujoPOS ya está listo'
  const cuerpo =
    `Hola ${lead.nombre || ''},\n\n` +
    `Gracias por tu pago — tu acceso a FlujoPOS ya está activo.\n\n` +
    `Usuario: ${usuario}\n` +
    `Contraseña: ${password}\n\n` +
    `Entra aquí: https://flujopos.pages.dev/login.html\n` +
    `Te recomendamos cambiar la contraseña ni bien entres.\n\n` +
    `— FlujoPOS`
  const correo = await enviarCorreo(env, { para: lead.email, asunto, cuerpo })

  await env.DB.prepare('UPDATE leads SET estado = ? WHERE id = ?').bind('vendido', leadId).run()

  if (!correo.ok) {
    // La cuenta ya quedó creada aunque el correo falle; se lo decimos al admin para que lo mande a mano.
    return json({ ok: true, usuario, password, avisoCorreo: false, errorCorreo: correo.error })
  }
  return json({ ok: true, usuario, password, avisoCorreo: true })
}
