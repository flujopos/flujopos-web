import { leerSesion, sha256hex, json } from '../../_auth.js'

async function requiereAdmin(request, env) {
  const s = await leerSesion(request, env.SECRETO)
  if (!s || s.rol !== 'superadmin') return null
  return s
}

export async function onRequestGet({ request, env }) {
  if (!(await requiereAdmin(request, env))) return json({ error: 'No autorizado' }, 403)
  const { results } = await env.DB.prepare(
    'SELECT id, usuario, nombre, negocio, whatsapp, rol, activo, creado_en FROM usuarios ORDER BY id DESC'
  ).all()
  return json({ usuarios: results })
}

export async function onRequestPost({ request, env }) {
  if (!(await requiereAdmin(request, env))) return json({ error: 'No autorizado' }, 403)
  const { usuario, nombre, negocio, whatsapp, password } = await request.json().catch(() => ({}))
  if (!usuario || !nombre || !password) return json({ error: 'usuario, nombre y password son obligatorios' }, 400)
  if (password.length < 6) return json({ error: 'La contraseña necesita 6+ caracteres' }, 400)

  const salt = crypto.randomUUID()
  const hash = await sha256hex(salt + password)
  try {
    await env.DB.prepare(
      'INSERT INTO usuarios (usuario, nombre, negocio, whatsapp, pass_salt, pass_hash, rol) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(usuario.trim().toLowerCase(), nombre, negocio || null, whatsapp || null, salt, hash, 'cliente').run()
  } catch (e) {
    return json({ error: 'Ese nombre de usuario ya existe' }, 409)
  }
  return json({ ok: true })
}

// Activar/desactivar o cambiar contraseña
export async function onRequestPut({ request, env }) {
  if (!(await requiereAdmin(request, env))) return json({ error: 'No autorizado' }, 403)
  const { id, activo, password } = await request.json().catch(() => ({}))
  if (!id) return json({ error: 'Falta id' }, 400)
  if (typeof activo === 'number') {
    await env.DB.prepare('UPDATE usuarios SET activo = ? WHERE id = ? AND rol != ?').bind(activo, id, 'superadmin').run()
  }
  if (password) {
    if (password.length < 6) return json({ error: 'Contraseña muy corta' }, 400)
    const salt = crypto.randomUUID()
    const hash = await sha256hex(salt + password)
    await env.DB.prepare('UPDATE usuarios SET pass_salt = ?, pass_hash = ? WHERE id = ?').bind(salt, hash, id).run()
  }
  return json({ ok: true })
}
