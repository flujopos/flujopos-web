import { sha256hex, crearSesion, cookieSesion, json } from '../_auth.js'

export async function onRequestPost({ request, env }) {
  const { usuario, password } = await request.json().catch(() => ({}))
  if (!usuario || !password) return json({ error: 'Faltan datos' }, 400)

  const u = await env.DB.prepare('SELECT * FROM usuarios WHERE usuario = ? AND activo = 1')
    .bind(usuario.trim().toLowerCase()).first()
  if (!u) return json({ error: 'Usuario o contraseña incorrectos' }, 401)

  const hash = await sha256hex(u.pass_salt + password)
  if (hash !== u.pass_hash) return json({ error: 'Usuario o contraseña incorrectos' }, 401)

  const sesion = await crearSesion(u, env.SECRETO)
  return json({ ok: true, rol: u.rol, nombre: u.nombre },
    200, { 'Set-Cookie': cookieSesion(sesion) })
}
