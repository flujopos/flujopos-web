# TAREAS PARA CLAUDE CODE — Desplegar el Portal FlujoPOS

Eres Claude Code. Este proyecto ya está construido y probado. Tu tarea es
DESPLEGARLO, no modificar el código. Sigue estos pasos en orden y, si algo
falla, muestra el error exacto y ayuda a resolverlo antes de continuar.

## Qué es este proyecto

Portal completo de FlujoPOS en Cloudflare Pages + Functions + D1:
- `/` landing de venta con CHATBOT integrado (los interesados quedan
  registrados como leads y se avisa al WhatsApp del dueño si se configura)
- `/login.html` acceso con usuario y contraseña
- `/portal.html` vista del CLIENTE: abre su sistema y ve tutoriales
- `/admin.html` vista SUPERADMIN: leads del chatbot, crear/suspender
  clientes, abrir el sistema
- `/app/` el sistema POS (PWA con IndexedDB) — PROTEGIDO: solo con sesión
- `functions/` la API (login, leads, admin) sobre D1
- `schema.sql` la base de datos con el superadmin sembrado

Credenciales iniciales del superadmin (el usuario debe cambiar la
contraseña después): usuario `derly` · contraseña `FlujoAdmin2026`

## Paso 1 — Preparar

```bash
cd ~/flujopos-portal
npm install -g wrangler   # o usa npx wrangler en cada comando
wrangler login            # abre el navegador; iniciar sesión con la cuenta de Cloudflare (Flujopos@gmail.com)
```

## Paso 2 — Crear la base de datos D1

```bash
wrangler d1 create flujopos-db
```

La salida muestra un `database_id`. EDITA `wrangler.toml` y reemplaza
`REEMPLAZAR_CON_ID_REAL` por ese id.

Aplicar el esquema en la nube:

```bash
wrangler d1 execute flujopos-db --remote --file=schema.sql
```

## Paso 3 — Probar localmente (opcional pero recomendado)

```bash
wrangler d1 execute flujopos-db --local --file=schema.sql
wrangler pages dev
```

Abrir http://localhost:8788 y verificar:
1. La landing carga y el botón flotante abre el chatbot
2. Conversar con el bot y dejar nombre + teléfono
3. /login.html → entrar con derly / FlujoAdmin2026 → debe llevar a /admin.html
4. En admin: el lead del paso 2 aparece en "Interesados"
5. Crear un cliente de prueba, cerrar sesión, entrar con ese cliente →
   debe llevar a /portal.html → "Abrir FlujoPOS" abre el sistema
6. Sin sesión, ir directo a /app/ debe redirigir al login

## Paso 4 — Desplegar a producción

```bash
wrangler pages deploy public --project-name flujopos-portal
```

La primera vez pregunta si crear el proyecto: sí, production branch: main.
Al terminar muestra la URL (algo como flujopos-portal.pages.dev).

## Paso 5 — Variables de producción (obligatorio)

Generar un secreto aleatorio y configurarlo:

```bash
openssl rand -hex 32   # copia el resultado
wrangler pages secret put SECRETO --project-name flujopos-portal
# pega el valor generado cuando lo pida
wrangler pages secret put WSP_ADMIN --project-name flujopos-portal
# valor: 51995255863
```

(CALLMEBOT_KEY es opcional — activa el aviso por WhatsApp de cada lead;
se configura después siguiendo https://www.callmebot.com/blog/free-api-whatsapp-messages/)

Tras configurar los secretos, re-desplegar para que tomen efecto:

```bash
wrangler pages deploy public --project-name flujopos-portal
```

## Paso 6 — Subir el código a GitHub (para futuras actualizaciones)

El repositorio ya existe: https://github.com/flujopos/flujopos-web

```bash
cd ~/flujopos-portal
git init
git add -A
git commit -m "Portal FlujoPOS: landing + chatbot + login + admin + POS protegido"
git branch -M main
git remote add origin https://github.com/flujopos/flujopos-web.git
git push -u origin main
```

Si el push pide autenticación: usar `gh auth login` (GitHub CLI) o un
token personal de GitHub (Settings → Developer settings → Tokens).
Guía al usuario si hace falta.

## Paso 7 — Verificación final en producción

Abrir la URL de producción y repetir las 6 comprobaciones del Paso 3.
Recordarle al usuario:
- Su acceso: derly / FlujoAdmin2026 (CAMBIAR la contraseña pronto)
- El proyecto viejo de Pages ("Flujopos", el de solo la landing) puede
  eliminarse desde el dashboard cuando confirme que el nuevo funciona.

## Notas técnicas (por si algo falla)

- Los bindings (D1) se leen de wrangler.toml automáticamente en Pages.
- Si /api/* devuelve error 500: casi siempre es que falta el binding DB
  o el secreto SECRETO. Verificar Paso 2 y Paso 5.
- El middleware functions/app/_middleware.js es el que protege /app/.
- No modificar la lógica de _auth.js: las sesiones son cookies firmadas
  HMAC con SECRETO; cambiarlo invalida las sesiones activas (no es grave,
  solo obliga a entrar de nuevo).
