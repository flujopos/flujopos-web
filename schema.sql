-- FlujoPOS Portal · Esquema de base de datos (Cloudflare D1)

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT UNIQUE NOT NULL,        -- nombre de acceso (ej. ferreteria-rosa)
  nombre TEXT NOT NULL,                -- nombre visible (ej. Rosa Chávez)
  negocio TEXT,                        -- nombre del negocio
  whatsapp TEXT,                       -- contacto del cliente
  pass_salt TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'cliente', -- 'superadmin' | 'cliente'
  activo INTEGER NOT NULL DEFAULT 1,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT,
  whatsapp TEXT,
  email TEXT,
  interes TEXT,                        -- qué preguntó / en qué quedó
  conversacion TEXT,                   -- transcripción del chat
  estado TEXT NOT NULL DEFAULT 'nuevo',-- 'nuevo' | 'quiere_comprar' | 'contactado' | 'vendido' | 'descartado'
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Usuario superadmin inicial (Derly)
-- usuario: derly | contraseña inicial: FlujoAdmin2026 (cámbiala tras entrar)
-- hash = SHA-256(salt + contraseña)
INSERT OR IGNORE INTO usuarios (usuario, nombre, negocio, pass_salt, pass_hash, rol)
VALUES ('derly', 'Derly', 'FlujoPOS', 'fp-salt-inicial-01', '57a4a358e2adfa7aa17a496db2acce7b567eecfe135d4d02b26860f8885deaa7', 'superadmin');
