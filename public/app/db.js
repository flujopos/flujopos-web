// ══════════════════════════════════════════════════════════════
// FlujoPOS · Motor de datos local (IndexedDB)
// Todo se guarda en el navegador del cliente, sin servidor, sin internet.
// ══════════════════════════════════════════════════════════════

const DB_NAME = 'flujopos'
const DB_VERSION = 1

// Almacenes (equivalen a las "tablas" del sistema)
const STORES = {
  config: 'config',            // datos del negocio, IGV, logo
  usuarios: 'usuarios',        // dueño + usuarios secundarios
  productos: 'productos',      // catálogo con stock
  movimientos: 'movimientos',  // kardex de entradas/salidas
  ventas: 'ventas',            // ventas registradas
  cotizaciones: 'cotizaciones',// cotizaciones
  turnos: 'turnos',            // turnos de caja
  caja: 'caja',                // movimientos de caja del turno
  proveedores: 'proveedores'   // proveedores para ingresos
}

let _db = null

// Pide al navegador que NO borre los datos aunque falte espacio.
// Sin esto, el navegador podría eliminar ventas cuando el disco se llena.
export async function asegurarPersistencia() {
  if (navigator.storage && navigator.storage.persist) {
    const yaEsPersistente = await navigator.storage.persisted()
    if (!yaEsPersistente) {
      const concedido = await navigator.storage.persist()
      return concedido
    }
    return true
  }
  return false
}

export function abrirDB() {
  if (_db) return Promise.resolve(_db)
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (e) => {
      const db = e.target.result
      // config y caja_chica usan clave fija; el resto usa 'id'
      if (!db.objectStoreNames.contains(STORES.config))
        db.createObjectStore(STORES.config, { keyPath: 'clave' })
      for (const s of ['usuarios','productos','movimientos','ventas','cotizaciones','turnos','caja','proveedores']) {
        if (!db.objectStoreNames.contains(s)) {
          const store = db.createObjectStore(s, { keyPath: 'id' })
          if (s === 'movimientos') store.createIndex('producto_id', 'producto_id')
          if (s === 'ventas') store.createIndex('turno_id', 'turno_id')
          if (s === 'caja') store.createIndex('turno_id', 'turno_id')
        }
      }
    }
    req.onsuccess = () => { _db = req.result; resolve(_db) }
    req.onerror = () => reject(req.error)
  })
}

function tx(store, modo = 'readonly') {
  return abrirDB().then((db) => db.transaction(store, modo).objectStore(store))
}

// ── Operaciones genéricas ─────────────────────────────────────
export async function poner(store, obj) {
  const os = await tx(store, 'readwrite')
  return new Promise((res, rej) => {
    const r = os.put(obj)
    r.onsuccess = () => res(obj)
    r.onerror = () => rej(r.error)
  })
}

export async function obtener(store, id) {
  const os = await tx(store)
  return new Promise((res, rej) => {
    const r = os.get(id)
    r.onsuccess = () => res(r.result || null)
    r.onerror = () => rej(r.error)
  })
}

export async function listar(store) {
  const os = await tx(store)
  return new Promise((res, rej) => {
    const r = os.getAll()
    r.onsuccess = () => res(r.result || [])
    r.onerror = () => rej(r.error)
  })
}

export async function borrar(store, id) {
  const os = await tx(store, 'readwrite')
  return new Promise((res, rej) => {
    const r = os.delete(id)
    r.onsuccess = () => res()
    r.onerror = () => rej(r.error)
  })
}

export async function listarPorIndice(store, indice, valor) {
  const os = await tx(store)
  return new Promise((res, rej) => {
    const idx = os.index(indice)
    const r = idx.getAll(valor)
    r.onsuccess = () => res(r.result || [])
    r.onerror = () => rej(r.error)
  })
}

export const id = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2))

// ── Semilla inicial: config, unidades e IGV ──────────────────
export const UNIDADES = ['unidad','caja','kilo','gramo','metro','litro','rollo','par','docena','mililitro','tonelada']

export async function inicializarSiVacio() {
  const cfg = await obtener(STORES.config, 'negocio_nombre')
  if (!cfg) {
    await poner(STORES.config, { clave: 'negocio_nombre', valor: '' })
    await poner(STORES.config, { clave: 'negocio_ruc', valor: '' })
    await poner(STORES.config, { clave: 'igv_porcentaje', valor: '18' })
    await poner(STORES.config, { clave: 'logo_data', valor: '' })
    await poner(STORES.config, { clave: 'caja_chica_fondo', valor: '0' })
    await poner(STORES.config, { clave: 'caja_chica_actual', valor: '0' })
  }
}

export async function getConfig(clave) {
  const r = await obtener(STORES.config, clave)
  return r ? r.valor : null
}
export async function setConfig(clave, valor) {
  return poner(STORES.config, { clave, valor: String(valor) })
}

export { STORES }
