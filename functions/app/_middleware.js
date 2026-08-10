// Protege TODO lo que está bajo /app (el sistema FlujoPOS).
// Sin sesión válida, redirige al login. Este es el candado del producto:
// solo quien compró (y recibió su usuario) puede abrir el sistema.
import { leerSesion } from '../_auth.js'

export async function onRequest({ request, env, next }) {
  const s = await leerSesion(request, env.SECRETO)
  if (!s) {
    return Response.redirect(new URL('/login.html', request.url).toString(), 302)
  }
  return next()
}
