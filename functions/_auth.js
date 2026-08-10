// FlujoPOS Portal · Utilidades de autenticación (compartidas por las API)
// Sesiones: cookie firmada con HMAC-SHA256 usando el secreto SECRETO (variable de entorno)

const te = new TextEncoder()

export async function sha256hex(texto) {
  const buf = await crypto.subtle.digest('SHA-256', te.encode(texto))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function hmacFirma(datos, secreto) {
  const key = await crypto.subtle.importKey('raw', te.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, te.encode(datos))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Crea el valor de la cookie de sesión: base64(payload).firma
export async function crearSesion(usuario, secreto, dias = 30) {
  const payload = JSON.stringify({ uid: usuario.id, u: usuario.usuario, rol: usuario.rol, exp: Date.now() + dias * 86400000 })
  const b64 = btoa(unescape(encodeURIComponent(payload)))
  const firma = await hmacFirma(b64, secreto)
  return b64 + '.' + firma
}

// Valida la cookie y devuelve el payload o null
export async function leerSesion(request, secreto) {
  const cookie = request.headers.get('Cookie') || ''
  const m = cookie.match(/(?:^|;\s*)fp_sesion=([^;]+)/)
  if (!m) return null
  const [b64, firma] = m[1].split('.')
  if (!b64 || !firma) return null
  const esperada = await hmacFirma(b64, secreto)
  if (firma !== esperada) return null
  try {
    const payload = JSON.parse(decodeURIComponent(escape(atob(b64))))
    if (payload.exp < Date.now()) return null
    return payload
  } catch { return null }
}

export function cookieSesion(valor, dias = 30) {
  const exp = new Date(Date.now() + dias * 86400000).toUTCString()
  return `fp_sesion=${valor}; Path=/; Expires=${exp}; HttpOnly; Secure; SameSite=Lax`
}

export const cookieBorrar = 'fp_sesion=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax'

export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...headers } })
