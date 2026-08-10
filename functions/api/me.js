import { leerSesion, json } from '../_auth.js'
export async function onRequestGet({ request, env }) {
  const s = await leerSesion(request, env.SECRETO)
  if (!s) return json({ auth: false }, 401)
  return json({ auth: true, usuario: s.u, rol: s.rol })
}
