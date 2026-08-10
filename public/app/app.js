// ══════════════════════════════════════════════════════════════
// FlujoPOS · Aplicación (corre 100% local en el navegador)
// ══════════════════════════════════════════════════════════════
import {
  abrirDB, asegurarPersistencia, inicializarSiVacio, id,
  poner, obtener, listar, borrar, listarPorIndice,
  getConfig, setConfig, STORES, UNIDADES
} from './db.js'

// ── Estado en memoria ─────────────────────────────────────────
const S = {
  usuario: null,      // usuario logueado
  turno: null,        // turno abierto actual
  carrito: [],        // items del punto de venta
  cotItems: [],       // items de la cotización en curso
  ingresoItems: [],   // items del ingreso de mercadería en curso
  pantalla: 'pos'
}

// ── Utilidades ────────────────────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel)
const money = (n) => 'S/ ' + (Number(n) || 0).toFixed(2)
const hoyISO = () => new Date().toISOString()
const esHoy = (iso) => iso && iso.slice(0, 10) === new Date().toISOString().slice(0, 10)

function toast(msg, tipo = '') {
  const t = $('#toast')
  t.textContent = msg
  t.className = 'toast show ' + tipo
  setTimeout(() => (t.className = 'toast'), 1800)
}

const ICON = {
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>'
}

// ══════════════════════════════════════════════════════════════
// ARRANQUE
// ══════════════════════════════════════════════════════════════
async function arrancar() {
  await abrirDB()
  await asegurarPersistencia()
  await inicializarSiVacio()

  const usuarios = await listar(STORES.usuarios)
  if (usuarios.length === 0) {
    renderSetup()
  } else {
    renderLogin(usuarios)
  }
}

// ══════════════════════════════════════════════════════════════
// SETUP INICIAL (primera vez — crear dueño)
// ══════════════════════════════════════════════════════════════
function renderSetup() {
  $('#root').innerHTML = `
    <div class="center-screen">
      <div class="auth-card">
        <div class="auth-logo"><div class="logo-mark">F</div><span>FlujoPOS</span></div>
        <p class="auth-sub">Configura tu negocio para empezar</p>
        <div class="field">
          <label>Nombre del negocio</label>
          <input type="text" id="suNegocio" placeholder="Ej. Ferretería El Constructor" />
        </div>
        <div class="field">
          <label>Tu nombre (dueño)</label>
          <input type="text" id="suNombre" placeholder="Ej. Derly" />
        </div>
        <div class="field">
          <label>Contraseña</label>
          <input type="password" id="suPass" placeholder="Mínimo 4 caracteres" />
        </div>
        <button class="btn btn-primary btn-lg" id="suBtn">Crear mi negocio</button>
      </div>
    </div>`
  $('#suBtn').onclick = async () => {
    const negocio = $('#suNegocio').value.trim()
    const nombre = $('#suNombre').value.trim()
    const pass = $('#suPass').value
    if (!negocio) return toast('Escribe el nombre del negocio', 'err')
    if (!nombre) return toast('Escribe tu nombre', 'err')
    if (pass.length < 4) return toast('La contraseña necesita 4 caracteres', 'err')

    await setConfig('negocio_nombre', negocio)
    const dueno = {
      id: id(), es_dueno: true, nombre, password: pass,
      etiqueta_rol: 'Dueño', activo: true, creado_en: hoyISO()
    }
    await poner(STORES.usuarios, dueno)
    toast('¡Negocio creado!', 'ok')
    S.usuario = dueno
    renderApp()
  }
}

// ══════════════════════════════════════════════════════════════
// LOGIN
// ══════════════════════════════════════════════════════════════
function renderLogin(usuarios) {
  const activos = usuarios.filter((u) => u.activo)
  $('#root').innerHTML = `
    <div class="center-screen">
      <div class="auth-card">
        <div class="auth-logo"><div class="logo-mark">F</div><span>FlujoPOS</span></div>
        <p class="auth-sub">¿Quién va a usar el sistema?</p>
        <div class="user-pick" id="userPick"></div>
      </div>
    </div>`
  const cont = $('#userPick')
  cont.innerHTML = activos.map((u) => `
    <button class="user-btn" data-id="${u.id}">
      <div class="user-avatar ${u.es_dueno ? 'owner' : ''}">${u.nombre.charAt(0).toUpperCase()}</div>
      <div><div class="user-name">${u.nombre}</div><div class="user-role">${u.es_dueno ? 'Dueño · acceso total' : u.etiqueta_rol}</div></div>
    </button>`).join('')
  cont.querySelectorAll('.user-btn').forEach((btn) => {
    btn.onclick = () => pedirClave(activos.find((u) => u.id === btn.dataset.id))
  })
}

function pedirClave(usuario) {
  const esDueno = usuario.es_dueno
  $('#root').innerHTML = `
    <div class="center-screen">
      <div class="auth-card">
        <div class="auth-logo"><div class="logo-mark">F</div><span>FlujoPOS</span></div>
        <p class="auth-sub">Hola, ${usuario.nombre}</p>
        <div class="field">
          <label>${esDueno ? 'Contraseña' : 'PIN'}</label>
          <input type="password" id="clave" placeholder="${esDueno ? 'Tu contraseña' : 'Tu PIN'}" autofocus />
        </div>
        <button class="btn btn-primary btn-lg" id="entrar">Entrar</button>
        <button class="btn btn-ghost btn-lg" id="volver" style="margin-top:8px">Volver</button>
      </div>
    </div>`
  const intentar = async () => {
    const clave = $('#clave').value
    const valido = esDueno ? clave === usuario.password : clave === usuario.pin
    if (!valido) return toast('Clave incorrecta', 'err')
    S.usuario = usuario
    // buscar turno abierto de este usuario
    const turnos = await listar(STORES.turnos)
    S.turno = turnos.find((t) => t.usuario_id === usuario.id && t.estado === 'abierto') || null
    renderApp()
  }
  $('#entrar').onclick = intentar
  $('#clave').onkeydown = (e) => { if (e.key === 'Enter') intentar() }
  $('#volver').onclick = () => arrancar()
}

// ══════════════════════════════════════════════════════════════
// APP PRINCIPAL (marco con pestañas)
// ══════════════════════════════════════════════════════════════
async function renderApp() {
  const negocio = await getConfig('negocio_nombre')
  const dueno = S.usuario.es_dueno
  const perm = S.usuario.permisos || {}
  const puedeAlmacen = dueno || perm.acceso_almacen
  const puedeReportes = dueno || perm.ver_reportes
  const puedeCotizar = dueno || perm.acceso_cotizador !== false

  const tabs = [
    { k: 'pos', label: 'Venta', icon: ICON.cart, show: true },
    { k: 'almacen', label: 'Almacén', icon: ICON.box, show: puedeAlmacen },
    { k: 'cotizador', label: 'Cotizador', icon: ICON.doc, show: puedeCotizar },
    { k: 'caja', label: 'Caja', icon: ICON.cash, show: true },
    { k: 'usuarios', label: 'Usuarios', icon: ICON.users, show: dueno },
    { k: 'reportes', label: 'Reportes', icon: ICON.chart, show: puedeReportes }
  ].filter((t) => t.show)

  $('#root').innerHTML = `
    <div class="app">
      <div class="topbar">
        <div class="logo"><div class="logo-mark">F</div>${negocio || 'FlujoPOS'}</div>
        <div class="topbar-right">
          <span>${S.usuario.nombre}${dueno ? ' · dueño' : ''}</span>
          <span class="turno-badge"><span class="dot ${S.turno ? '' : 'off'}"></span>${S.turno ? 'Turno abierto' : 'Sin turno'}</span>
          <button class="btn btn-ghost" id="salir" style="color:#93a1b5;padding:6px 10px">Salir</button>
        </div>
      </div>
      <div class="tabbar" id="tabbar">
        ${tabs.map((t) => `<button class="tab ${t.k === S.pantalla ? 'active' : ''}" data-k="${t.k}">${t.icon}${t.label}</button>`).join('')}
      </div>
      <div class="main"><div id="pantalla"></div></div>
    </div>`

  $('#salir').onclick = () => { S.usuario = null; S.turno = null; S.carrito = []; arrancar() }
  $('#tabbar').querySelectorAll('.tab').forEach((tab) => {
    tab.onclick = () => { S.pantalla = tab.dataset.k; renderApp() }
  })

  if (!tabs.find((t) => t.k === S.pantalla)) S.pantalla = 'pos'
  const render = {
    pos: renderPOS, almacen: renderAlmacen, cotizador: renderCotizador,
    caja: renderCaja, usuarios: renderUsuarios, reportes: renderReportes
  }[S.pantalla]
  render()
}

// ══════════════════════════════════════════════════════════════
// PUNTO DE VENTA
// ══════════════════════════════════════════════════════════════
async function renderPOS() {
  const cont = $('#pantalla')
  if (!S.turno) {
    cont.innerHTML = `
      <div class="card" style="max-width:440px;margin:40px auto;text-align:center">
        <div class="card-title" style="text-align:center">Abre tu turno para vender</div>
        <p style="color:var(--ink-2);font-size:14px;margin-bottom:16px">Cuenta el efectivo con el que empiezas y regístralo.</p>
        <div class="field" style="text-align:left">
          <label>Efectivo inicial en caja</label>
          <input type="number" id="montoApertura" placeholder="0.00" value="0" />
        </div>
        <button class="btn btn-primary btn-lg" id="btnAbrir">Abrir turno</button>
      </div>`
    $('#btnAbrir').onclick = async () => {
      const monto = Number($('#montoApertura').value) || 0
      const turno = {
        id: id(), usuario_id: S.usuario.id, usuario_nombre: S.usuario.nombre,
        apertura_en: hoyISO(), monto_apertura: monto, estado: 'abierto'
      }
      await poner(STORES.turnos, turno)
      await poner(STORES.caja, { id: id(), turno_id: turno.id, tipo: 'apertura', monto, concepto: 'Apertura de turno', en: hoyISO() })
      S.turno = turno
      toast('Turno abierto', 'ok')
      renderApp()
    }
    return
  }

  const productos = (await listar(STORES.productos)).filter((p) => p.activo !== false)
  const ventas = await listarPorIndice(STORES.ventas, 'turno_id', S.turno.id)
  const totalHoy = ventas.filter((v) => v.estado === 'completada').reduce((s, v) => s + v.total, 0)
  const stockBajo = productos.filter((p) => p.stock_actual <= p.stock_minimo).length
  const cajaMovs = await listarPorIndice(STORES.caja, 'turno_id', S.turno.id)
  const efectivo = cajaMovs.reduce((s, m) => {
    if (['apertura', 'venta_efectivo'].includes(m.tipo)) return s + m.monto
    if (['retiro'].includes(m.tipo)) return s - m.monto
    return s
  }, 0)
  const verCosto = S.usuario.es_dueno || S.usuario.permisos?.ver_precio_costo

  cont.innerHTML = `
    <div class="stats">
      <div class="stat"><div class="stat-label">Ventas de este turno</div><div class="stat-value">${money(totalHoy)}</div></div>
      <div class="stat"><div class="stat-label">Productos en stock bajo</div><div class="stat-value ${stockBajo ? 'warn' : 'ok'}">${stockBajo}</div></div>
      <div class="stat"><div class="stat-label">Efectivo en caja</div><div class="stat-value">${money(efectivo)}</div></div>
    </div>
    <div class="row">
      <div class="col card">
        <div class="card-title">Productos — toca para agregar</div>
        <input type="text" id="buscar" placeholder="Buscar por nombre o código..." style="margin-bottom:12px" />
        <div id="listaProd"></div>
      </div>
      <div class="col card" style="max-width:400px">
        <div class="card-title">Venta actual</div>
        <div id="carrito"></div>
        <div class="totals" id="totales"></div>
        <div style="margin-top:14px">
          <div class="field"><label>Forma de pago</label>
            <select id="canalPago"><option value="efectivo">Efectivo</option><option value="yape">Yape</option><option value="plin">Plin</option></select>
          </div>
          <button class="btn btn-primary btn-lg" id="btnCobrar">Cobrar</button>
        </div>
      </div>
    </div>`

  const pintarProductos = (filtro = '') => {
    const f = filtro.toLowerCase()
    const lista = productos.filter((p) => p.nombre.toLowerCase().includes(f) || (p.codigo || '').toLowerCase().includes(f))
    $('#listaProd').innerHTML = lista.length ? lista.map((p) => {
      const bajo = p.stock_actual <= p.stock_minimo
      return `<div class="prod-item" data-id="${p.id}">
        <div><div class="prod-name">${p.nombre}</div><div class="prod-meta">${p.codigo ? p.codigo + ' · ' : ''}${money(p.precio_venta)} / ${p.unidad}</div></div>
        <span class="pill ${bajo ? 'pill-warn' : 'pill-ok'}">Stock: ${p.stock_actual}</span>
      </div>`
    }).join('') : '<div class="empty">No hay productos. Agrégalos en la pestaña Almacén.</div>'
    $('#listaProd').querySelectorAll('.prod-item').forEach((el) => {
      el.onclick = () => agregarCarrito(productos.find((p) => p.id === el.dataset.id))
    })
  }

  const pintarCarrito = () => {
    const c = $('#carrito')
    if (S.carrito.length === 0) {
      c.innerHTML = '<div class="empty">Toca un producto para agregarlo</div>'
    } else {
      c.innerHTML = S.carrito.map((it) => `
        <div class="cart-item">
          <div style="flex:1"><div style="font-weight:600;font-size:14px">${it.nombre}</div><div style="font-size:12.5px;color:var(--ink-2)">${money(it.precio)} c/u</div></div>
          <div class="qty">
            <button class="qty-btn" data-m="-1" data-id="${it.id}">−</button>
            <span style="min-width:20px;text-align:center;font-weight:600">${it.cantidad}</span>
            <button class="qty-btn" data-m="1" data-id="${it.id}">+</button>
            <span style="min-width:66px;text-align:right;font-weight:600">${money(it.precio * it.cantidad)}</span>
          </div>
        </div>`).join('')
      c.querySelectorAll('.qty-btn').forEach((b) => {
        b.onclick = () => cambiarQty(b.dataset.id, Number(b.dataset.m))
      })
    }
    const bruto = S.carrito.reduce((s, it) => s + it.precio * it.cantidad, 0)
    const base = bruto / 1.18
    $('#totales').innerHTML = `
      <div class="total-row"><span>Subtotal</span><span>${money(base)}</span></div>
      <div class="total-row"><span>IGV (18%)</span><span>${money(bruto - base)}</span></div>
      <div class="total-row grand"><span>Total</span><span>${money(bruto)}</span></div>`
  }

  window.__pintarProd = pintarProductos
  window.__pintarCarrito = pintarCarrito
  pintarProductos()
  pintarCarrito()

  $('#buscar').oninput = (e) => pintarProductos(e.target.value)
  $('#btnCobrar').onclick = () => cobrar()

  function agregarCarrito(prod) {
    if (!prod) return
    if (prod.stock_actual <= 0) return toast('Sin stock', 'err')
    const ex = S.carrito.find((i) => i.id === prod.id)
    if (ex) {
      if (ex.cantidad + 1 > prod.stock_actual) return toast('No hay más stock', 'err')
      ex.cantidad++
    } else {
      S.carrito.push({ id: prod.id, nombre: prod.nombre, precio: prod.precio_venta, cantidad: 1, stockMax: prod.stock_actual })
    }
    pintarCarrito()
  }
  function cambiarQty(pid, delta) {
    const it = S.carrito.find((i) => i.id === pid)
    if (!it) return
    it.cantidad += delta
    if (it.cantidad <= 0) S.carrito = S.carrito.filter((i) => i.id !== pid)
    else if (it.cantidad > it.stockMax) { it.cantidad = it.stockMax; toast('Stock máximo', 'err') }
    pintarCarrito()
  }
}

async function cobrar() {
  if (S.carrito.length === 0) return toast('Agrega productos primero', 'err')
  const canal = $('#canalPago').value
  const bruto = S.carrito.reduce((s, it) => s + it.precio * it.cantidad, 0)
  const base = bruto / 1.18
  const ventaId = id()

  // descontar stock + registrar movimientos
  for (const it of S.carrito) {
    const prod = await obtener(STORES.productos, it.id)
    prod.stock_actual -= it.cantidad
    prod.actualizado_en = hoyISO()
    await poner(STORES.productos, prod)
    await poner(STORES.movimientos, {
      id: id(), producto_id: it.id, tipo: 'salida', cantidad: it.cantidad,
      motivo: 'venta', referencia_id: ventaId, usuario_id: S.usuario.id, en: hoyISO()
    })
  }

  const venta = {
    id: ventaId, turno_id: S.turno.id, usuario_id: S.usuario.id, usuario_nombre: S.usuario.nombre,
    items: S.carrito.map((i) => ({ producto_id: i.id, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio })),
    subtotal: base, igv: bruto - base, total: bruto, canal_pago: canal,
    estado: 'completada', emitido_sunat: false, vendida_en: hoyISO()
  }
  await poner(STORES.ventas, venta)

  if (canal === 'efectivo') {
    await poner(STORES.caja, { id: id(), turno_id: S.turno.id, tipo: 'venta_efectivo', monto: bruto, concepto: 'Venta', referencia_id: ventaId, en: hoyISO() })
  } else {
    await poner(STORES.caja, { id: id(), turno_id: S.turno.id, tipo: 'venta_' + canal, monto: bruto, concepto: 'Venta', referencia_id: ventaId, en: hoyISO() })
  }

  S.carrito = []
  toast('Venta registrada · ' + money(bruto), 'ok')

  // preguntar por comprobante SUNAT
  abrirModalSunat(venta)
  renderPOS()
}

function abrirModalSunat(venta) {
  const modal = document.createElement('div')
  modal.className = 'modal-bg show'
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-title">¿El cliente necesita comprobante?</div>
      <p style="color:var(--ink-2);font-size:14px;margin-bottom:18px">
        Si necesita boleta o factura, ábrela en el portal de SUNAT. La venta ya quedó registrada en tu sistema por ${money(venta.total)}.
      </p>
      <a class="btn btn-primary btn-lg" href="https://www.sunat.gob.pe/ol-ti-itconsultaunificadalibre/consultaUnificadaLibre/consulta" target="_blank" style="margin-bottom:8px;text-decoration:none">Abrir portal SUNAT</a>
      <button class="btn btn-lg" id="cerrarSunat">No necesita, cerrar</button>
    </div>`
  document.body.appendChild(modal)
  $('#cerrarSunat', modal).onclick = () => modal.remove()
  modal.onclick = (e) => { if (e.target === modal) modal.remove() }
}

// ══════════════════════════════════════════════════════════════
// ALMACÉN
// ══════════════════════════════════════════════════════════════
async function renderAlmacen() {
  const cont = $('#pantalla')
  const productos = await listar(STORES.productos)
  const verCosto = S.usuario.es_dueno || S.usuario.permisos?.ver_precio_costo

  cont.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <div class="card-title" style="margin:0">Inventario (${productos.length} productos)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="btnImportar">${ICON.box} Importar Excel</button>
          <button class="btn" id="btnIngreso">${ICON.truck} Ingreso por guía</button>
          <button class="btn" id="btnHistorial">${ICON.doc} Historial de ingresos</button>
          <button class="btn btn-primary" id="btnNuevoProd">+ Nuevo producto</button>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table>
          <thead><tr><th>Producto</th><th>Código</th>${verCosto ? '<th class="num">Costo</th>' : ''}<th class="num">Venta</th><th class="num">Stock</th><th class="num">Mínimo</th><th>Estado</th></tr></thead>
          <tbody id="tbodyProd"></tbody>
        </table>
      </div>
    </div>`

  const tbody = $('#tbodyProd')
  if (productos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty">Aún no tienes productos. Crea uno nuevo o importa tu inventario desde Excel.</div></td></tr>`
  } else {
    tbody.innerHTML = productos.map((p) => {
      const bajo = p.stock_actual <= p.stock_minimo
      return `<tr>
        <td style="font-weight:600">${p.nombre}</td>
        <td style="color:var(--ink-2)">${p.codigo || '—'}</td>
        ${verCosto ? `<td class="num">${money(p.precio_costo)}</td>` : ''}
        <td class="num">${money(p.precio_venta)}</td>
        <td class="num" style="font-weight:600">${p.stock_actual} ${p.unidad}</td>
        <td class="num">${p.stock_minimo}</td>
        <td><span class="pill ${bajo ? 'pill-warn' : 'pill-ok'}">${bajo ? 'Bajo' : 'OK'}</span></td>
      </tr>`
    }).join('')
  }

  $('#btnNuevoProd').onclick = () => modalProducto()
  $('#btnIngreso').onclick = () => modalIngreso(productos)
  $('#btnImportar').onclick = () => modalImportar()
  $('#btnHistorial').onclick = () => modalHistorialIngresos()
}

function modalProducto() {
  const modal = document.createElement('div')
  modal.className = 'modal-bg show'
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-title">Nuevo producto</div>
      <div class="field"><label>Nombre</label><input type="text" id="pNombre" placeholder="Ej. Cemento Sol 42.5kg" /></div>
      <div class="row">
        <div class="col field"><label>Código (opcional)</label><input type="text" id="pCodigo" /></div>
        <div class="col field"><label>Unidad</label><select id="pUnidad">${UNIDADES.map((u) => `<option>${u}</option>`).join('')}</select></div>
      </div>
      <div class="row">
        <div class="col field"><label>Precio costo</label><input type="number" id="pCosto" value="0" /></div>
        <div class="col field"><label>Precio venta</label><input type="number" id="pVenta" value="0" /></div>
      </div>
      <div class="row">
        <div class="col field"><label>Stock actual</label><input type="number" id="pStock" value="0" /></div>
        <div class="col field"><label>Stock mínimo</label><input type="number" id="pMin" value="0" /></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="btn btn-primary" id="pGuardar" style="flex:1">Guardar</button>
        <button class="btn" id="pCancelar" style="flex:1">Cancelar</button>
      </div>
    </div>`
  document.body.appendChild(modal)
  $('#pCancelar', modal).onclick = () => modal.remove()
  modal.onclick = (e) => { if (e.target === modal) modal.remove() }
  $('#pGuardar', modal).onclick = async () => {
    const nombre = $('#pNombre', modal).value.trim()
    if (!nombre) return toast('Escribe el nombre', 'err')
    const venta = Number($('#pVenta', modal).value) || 0
    if (venta < 0) return toast('Precio inválido', 'err')
    const stock = Number($('#pStock', modal).value) || 0
    const prod = {
      id: id(), nombre, codigo: $('#pCodigo', modal).value.trim() || null,
      unidad: $('#pUnidad', modal).value, precio_costo: Number($('#pCosto', modal).value) || 0,
      precio_venta: venta, stock_actual: stock, stock_minimo: Number($('#pMin', modal).value) || 0,
      activo: true, creado_en: hoyISO()
    }
    await poner(STORES.productos, prod)
    if (stock > 0) {
      await poner(STORES.movimientos, { id: id(), producto_id: prod.id, tipo: 'entrada', cantidad: stock, motivo: 'carga_inicial', usuario_id: S.usuario.id, en: hoyISO() })
    }
    modal.remove()
    toast('Producto agregado', 'ok')
    renderAlmacen()
  }
}

async function modalIngreso(productos) {
  if (productos.length === 0) return toast('Primero crea productos', 'err')
  S.ingresoItems = []
  const proveedores = await listar(STORES.proveedores)
  const modal = document.createElement('div')
  modal.className = 'modal-bg show'
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-title">Ingreso de mercadería</div>
      <div class="row">
        <div class="col field">
          <label>Proveedor</label>
          <input type="text" id="iProv" list="dlProveedores" placeholder="Ej. Distribuidora XYZ" />
          <datalist id="dlProveedores">${proveedores.map((p) => `<option value="${p.nombre}"></option>`).join('')}</datalist>
        </div>
        <div class="col field"><label>N° guía / factura</label><input type="text" id="iDoc" /></div>
      </div>
      <div class="field"><label>Producto</label>
        <div style="display:flex;gap:8px">
          <select id="iProd" style="flex:1">${productos.map((p) => `<option value="${p.id}">${p.nombre}</option>`).join('')}</select>
          <input type="number" id="iCant" placeholder="Cant." style="width:90px" />
          <button class="btn" id="iAgregar">Agregar</button>
        </div>
      </div>
      <div id="iLista" style="margin-bottom:14px"></div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary" id="iConfirmar" style="flex:1">Confirmar ingreso</button>
        <button class="btn" id="iCancelar" style="flex:1">Cancelar</button>
      </div>
    </div>`
  document.body.appendChild(modal)
  const pintar = () => {
    $('#iLista', modal).innerHTML = S.ingresoItems.length
      ? S.ingresoItems.map((it) => `<div class="cart-item"><span>${it.nombre} × ${it.cantidad}</span></div>`).join('')
      : '<div class="empty" style="padding:12px 0">Agrega productos recibidos</div>'
  }
  pintar()
  $('#iAgregar', modal).onclick = () => {
    const pid = $('#iProd', modal).value
    const cant = Number($('#iCant', modal).value)
    if (!cant || cant <= 0) return toast('Cantidad inválida', 'err')
    const prod = productos.find((p) => p.id === pid)
    S.ingresoItems.push({ id: pid, nombre: prod.nombre, cantidad: cant })
    $('#iCant', modal).value = ''
    pintar()
  }
  $('#iCancelar', modal).onclick = () => modal.remove()
  modal.onclick = (e) => { if (e.target === modal) modal.remove() }
  $('#iConfirmar', modal).onclick = async () => {
    if (S.ingresoItems.length === 0) return toast('Agrega al menos un producto', 'err')
    const proveedorNombre = $('#iProv', modal).value.trim() || null
    const documento = $('#iDoc', modal).value.trim() || null

    // Guarda/reutiliza el proveedor (sin duplicar por nombre) para el kardex y el autocompletado
    let proveedorId = null
    if (proveedorNombre) {
      const existente = proveedores.find((p) => p.nombre.toLowerCase() === proveedorNombre.toLowerCase())
      proveedorId = existente ? existente.id : id()
      if (!existente) await poner(STORES.proveedores, { id: proveedorId, nombre: proveedorNombre, creado_en: hoyISO() })
    }

    for (const it of S.ingresoItems) {
      const prod = await obtener(STORES.productos, it.id)
      prod.stock_actual += it.cantidad
      prod.actualizado_en = hoyISO()
      await poner(STORES.productos, prod)
      await poner(STORES.movimientos, {
        id: id(), producto_id: it.id, tipo: 'entrada', cantidad: it.cantidad, motivo: 'ingreso_guia',
        proveedor_id: proveedorId, proveedor: proveedorNombre, documento,
        usuario_id: S.usuario.id, en: hoyISO()
      })
    }
    modal.remove()
    toast('Stock actualizado', 'ok')
    renderAlmacen()
  }
}

async function modalHistorialIngresos() {
  const [movimientos, productos] = await Promise.all([listar(STORES.movimientos), listar(STORES.productos)])
  const prodPorId = Object.fromEntries(productos.map((p) => [p.id, p.nombre]))
  const ingresos = movimientos
    .filter((m) => m.motivo === 'ingreso_guia')
    .sort((a, b) => (a.en < b.en ? 1 : -1))

  const modal = document.createElement('div')
  modal.className = 'modal-bg show'
  modal.innerHTML = `
    <div class="modal" style="max-width:680px">
      <div class="modal-title">Historial de ingresos por guía</div>
      ${ingresos.length === 0
        ? '<div class="empty">Aún no registras ingresos por guía.</div>'
        : `<div style="overflow-x:auto"><table>
            <thead><tr><th>Fecha</th><th>Producto</th><th class="num">Cant.</th><th>Proveedor</th><th>N° guía/factura</th></tr></thead>
            <tbody>${ingresos.map((m) => `<tr>
              <td>${new Date(m.en).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })}</td>
              <td>${prodPorId[m.producto_id] || '—'}</td>
              <td class="num">${m.cantidad}</td>
              <td>${m.proveedor || '—'}</td>
              <td>${m.documento || '—'}</td>
            </tr>`).join('')}</tbody>
          </table></div>`}
      <button class="btn" id="hCerrar" style="margin-top:14px;width:100%">Cerrar</button>
    </div>`
  document.body.appendChild(modal)
  $('#hCerrar', modal).onclick = () => modal.remove()
  modal.onclick = (e) => { if (e.target === modal) modal.remove() }
}

function modalImportar() {
  const modal = document.createElement('div')
  modal.className = 'modal-bg show'
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-title">Importar inventario desde Excel</div>
      <p style="color:var(--ink-2);font-size:13.5px;margin-bottom:14px;line-height:1.5">
        Sube tu archivo Excel. Debe tener columnas: <strong>nombre, codigo, unidad, precio_costo, precio_venta, stock_actual, stock_minimo</strong>. La primera fila es el encabezado.
      </p>
      <input type="file" id="fileExcel" accept=".xlsx,.xls,.csv" style="margin-bottom:14px" />
      <div id="importPreview"></div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn btn-primary" id="impConfirmar" style="flex:1" disabled>Importar</button>
        <button class="btn" id="impCancelar" style="flex:1">Cancelar</button>
      </div>
    </div>`
  document.body.appendChild(modal)
  let porImportar = []
  $('#impCancelar', modal).onclick = () => modal.remove()
  modal.onclick = (e) => { if (e.target === modal) modal.remove() }
  $('#fileExcel', modal).onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    const XLSX = await cargarXLSX()
    const data = await file.arrayBuffer()
    const wb = XLSX.read(data)
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]])
    const errores = []
    porImportar = []
    rows.forEach((r, i) => {
      const fila = i + 2
      const nombre = String(r.nombre || '').trim()
      if (!nombre) { errores.push('Fila ' + fila + ': falta nombre'); return }
      const unidad = String(r.unidad || 'unidad').trim().toLowerCase()
      if (!UNIDADES.includes(unidad)) { errores.push('Fila ' + fila + ': unidad "' + r.unidad + '" no válida'); return }
      const venta = Number(r.precio_venta) || 0
      if (venta < 0) { errores.push('Fila ' + fila + ': precio negativo'); return }
      porImportar.push({
        id: id(), nombre, codigo: r.codigo ? String(r.codigo).trim() : null, unidad,
        precio_costo: Number(r.precio_costo) || 0, precio_venta: venta,
        stock_actual: Number(r.stock_actual) || 0, stock_minimo: Number(r.stock_minimo) || 0,
        activo: true, creado_en: hoyISO()
      })
    })
    $('#importPreview', modal).innerHTML = `
      <div style="background:var(--surface-2);border-radius:8px;padding:12px;font-size:13px">
        <div style="color:var(--ok);font-weight:600">✓ ${porImportar.length} productos listos para importar</div>
        ${errores.length ? `<div style="color:var(--danger);margin-top:6px">${errores.length} filas con error:<br>${errores.slice(0, 5).join('<br>')}</div>` : ''}
      </div>`
    $('#impConfirmar', modal).disabled = porImportar.length === 0
  }
  $('#impConfirmar', modal).onclick = async () => {
    for (const p of porImportar) {
      await poner(STORES.productos, p)
      if (p.stock_actual > 0) {
        await poner(STORES.movimientos, { id: id(), producto_id: p.id, tipo: 'entrada', cantidad: p.stock_actual, motivo: 'carga_inicial', usuario_id: S.usuario.id, en: hoyISO() })
      }
    }
    modal.remove()
    toast(porImportar.length + ' productos importados', 'ok')
    renderAlmacen()
  }
}

let _xlsx = null
async function cargarXLSX() {
  if (_xlsx) return _xlsx
  await new Promise((res, rej) => {
    const s = document.createElement('script')
    s.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js'
    s.onload = res; s.onerror = rej
    document.head.appendChild(s)
  })
  _xlsx = window.XLSX
  return _xlsx
}

// ══════════════════════════════════════════════════════════════
// COTIZADOR
// ══════════════════════════════════════════════════════════════
async function renderCotizador() {
  const cont = $('#pantalla')
  const productos = (await listar(STORES.productos)).filter((p) => p.activo !== false)
  S.cotItems = S.cotItems || []

  cont.innerHTML = `
    <div class="row">
      <div class="col card">
        <div class="card-title">Nueva cotización</div>
        <div class="row">
          <div class="col field"><label>Cliente</label><input type="text" id="cCliente" placeholder="Nombre del cliente" /></div>
          <div class="col field"><label>RUC / DNI (opcional)</label><input type="text" id="cDoc" /></div>
        </div>
        <div class="field"><label>Agregar producto</label>
          <div style="display:flex;gap:8px">
            <select id="cProd" style="flex:1">${productos.map((p) => `<option value="${p.id}">${p.nombre} — ${money(p.precio_venta)}</option>`).join('')}</select>
            <input type="number" id="cCant" value="1" style="width:80px" />
            <button class="btn" id="cAgregar">Agregar</button>
          </div>
        </div>
        <div id="cLista"></div>
      </div>
      <div class="col card" style="max-width:360px">
        <div class="card-title">Resumen</div>
        <div id="cResumen"></div>
        <div style="margin-top:14px;display:flex;flex-direction:column;gap:8px">
          <button class="btn btn-primary btn-lg" id="cPDF">Generar PDF con logo</button>
          <button class="btn btn-lg" id="cConvertir">Convertir a venta</button>
        </div>
      </div>
    </div>`

  if (productos.length === 0) { $('#cLista').innerHTML = '<div class="empty">Primero crea productos en Almacén.</div>' }

  const pintar = () => {
    $('#cLista').innerHTML = S.cotItems.length
      ? S.cotItems.map((it, i) => `<div class="cart-item"><span style="flex:1">${it.nombre} × ${it.cantidad}</span><span style="font-weight:600">${money(it.precio * it.cantidad)}</span><button class="qty-btn" data-i="${i}" style="margin-left:8px">×</button></div>`).join('')
      : '<div class="empty">Sin productos en la cotización</div>'
    const bruto = S.cotItems.reduce((s, it) => s + it.precio * it.cantidad, 0)
    const base = bruto / 1.18
    $('#cResumen').innerHTML = `
      <div class="total-row"><span>Subtotal</span><span>${money(base)}</span></div>
      <div class="total-row"><span>IGV (18%)</span><span>${money(bruto - base)}</span></div>
      <div class="total-row grand"><span>Total</span><span>${money(bruto)}</span></div>`
    $('#cLista').querySelectorAll('.qty-btn').forEach((b) => {
      b.onclick = () => { S.cotItems.splice(Number(b.dataset.i), 1); pintar() }
    })
  }
  pintar()

  $('#cAgregar').onclick = () => {
    const pid = $('#cProd').value
    const cant = Number($('#cCant').value) || 1
    const prod = productos.find((p) => p.id === pid)
    if (!prod) return
    S.cotItems.push({ id: pid, nombre: prod.nombre, precio: prod.precio_venta, cantidad: cant })
    pintar()
  }
  $('#cPDF').onclick = async () => {
    if (S.cotItems.length === 0) return toast('Agrega productos', 'err')
    await generarPDFCotizacion()
  }
  $('#cConvertir').onclick = async () => {
    if (S.cotItems.length === 0) return toast('Agrega productos', 'err')
    if (!S.turno) return toast('Abre un turno en la pestaña Venta primero', 'err')
    const bruto = S.cotItems.reduce((s, it) => s + it.precio * it.cantidad, 0)
    const base = bruto / 1.18
    const ventaId = id()
    for (const it of S.cotItems) {
      const prod = await obtener(STORES.productos, it.id)
      if (prod.stock_actual < it.cantidad) return toast('Stock insuficiente de ' + it.nombre, 'err')
    }
    for (const it of S.cotItems) {
      const prod = await obtener(STORES.productos, it.id)
      prod.stock_actual -= it.cantidad
      await poner(STORES.productos, prod)
      await poner(STORES.movimientos, { id: id(), producto_id: it.id, tipo: 'salida', cantidad: it.cantidad, motivo: 'venta', referencia_id: ventaId, usuario_id: S.usuario.id, en: hoyISO() })
    }
    await poner(STORES.ventas, {
      id: ventaId, turno_id: S.turno.id, usuario_id: S.usuario.id, usuario_nombre: S.usuario.nombre,
      cliente_nombre: $('#cCliente').value.trim() || null,
      items: S.cotItems.map((i) => ({ producto_id: i.id, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio })),
      subtotal: base, igv: bruto - base, total: bruto, canal_pago: 'efectivo', estado: 'completada', vendida_en: hoyISO()
    })
    await poner(STORES.caja, { id: id(), turno_id: S.turno.id, tipo: 'venta_efectivo', monto: bruto, concepto: 'Venta de cotización', referencia_id: ventaId, en: hoyISO() })
    S.cotItems = []
    toast('Cotización convertida a venta', 'ok')
    renderCotizador()
  }
}

async function generarPDFCotizacion() {
  const negocio = await getConfig('negocio_nombre')
  const logo = await getConfig('logo_data')
  const cliente = $('#cCliente').value.trim() || 'Cliente'
  const bruto = S.cotItems.reduce((s, it) => s + it.precio * it.cantidad, 0)
  const base = bruto / 1.18
  const fecha = new Date().toLocaleDateString('es-PE')
  const w = window.open('', '_blank')
  w.document.write(`
    <html><head><title>Cotización</title><style>
      body{font-family:system-ui,sans-serif;padding:40px;color:#16202e}
      .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1f6feb;padding-bottom:16px;margin-bottom:20px}
      h1{font-size:22px;margin:0}.sub{color:#5b6675;font-size:13px}
      table{width:100%;border-collapse:collapse;margin:20px 0}
      th{background:#f4f6f9;text-align:left;padding:10px;font-size:12px;text-transform:uppercase;color:#5b6675}
      td{padding:10px;border-bottom:1px solid #e2e6ec}
      .num{text-align:right}.tot{text-align:right;font-size:18px;font-weight:700;margin-top:8px}
      .logo{max-height:60px;max-width:180px}
    </style></head><body>
      <div class="head">
        <div>${logo ? `<img src="${logo}" class="logo"/>` : `<h1>${negocio || 'Mi Negocio'}</h1>`}<div class="sub">${negocio || ''}</div></div>
        <div style="text-align:right"><h1>COTIZACIÓN</h1><div class="sub">Fecha: ${fecha}</div><div class="sub">Cliente: ${cliente}</div></div>
      </div>
      <table><thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">P. Unit.</th><th class="num">Total</th></tr></thead>
      <tbody>${S.cotItems.map((it) => `<tr><td>${it.nombre}</td><td class="num">${it.cantidad}</td><td class="num">${money(it.precio)}</td><td class="num">${money(it.precio * it.cantidad)}</td></tr>`).join('')}</tbody></table>
      <div class="tot">Subtotal: ${money(base)}<br>IGV (18%): ${money(bruto - base)}<br>Total: ${money(bruto)}</div>
      <p style="margin-top:30px;color:#8a94a3;font-size:12px">Cotización válida por 7 días. Precios incluyen IGV.</p>
      <script>window.print()</script>
    </body></html>`)
  w.document.close()
}

// ══════════════════════════════════════════════════════════════
// CAJA
// ══════════════════════════════════════════════════════════════
async function renderCaja() {
  const cont = $('#pantalla')
  if (!S.turno) {
    cont.innerHTML = '<div class="card" style="max-width:440px;margin:40px auto"><div class="empty">Abre un turno en la pestaña Venta para usar la caja.</div></div>'
    return
  }
  const movs = await listarPorIndice(STORES.caja, 'turno_id', S.turno.id)
  const ventasEf = movs.filter((m) => m.tipo === 'venta_efectivo').reduce((s, m) => s + m.monto, 0)
  const ventasDig = movs.filter((m) => m.tipo === 'venta_yape' || m.tipo === 'venta_plin').reduce((s, m) => s + m.monto, 0)
  const retiros = movs.filter((m) => m.tipo === 'retiro').reduce((s, m) => s + m.monto, 0)
  const esperado = S.turno.monto_apertura + ventasEf - retiros

  cont.innerHTML = `
    <div class="row">
      <div class="col card">
        <div class="card-title">Estado del turno</div>
        <div class="total-row"><span>Apertura</span><span>${money(S.turno.monto_apertura)}</span></div>
        <div class="total-row"><span>Ventas en efectivo</span><span>${money(ventasEf)}</span></div>
        <div class="total-row"><span>Ventas Yape / Plin</span><span>${money(ventasDig)}</span></div>
        <div class="total-row" style="color:var(--danger)"><span>Retiros</span><span>−${money(retiros)}</span></div>
        <div class="total-row grand"><span>Efectivo esperado en caja</span><span>${money(esperado)}</span></div>
      </div>
      <div class="col card" style="max-width:380px">
        <div class="card-title">Retirar de caja</div>
        <div class="field"><label>Monto</label><input type="number" id="rMonto" placeholder="0.00" /></div>
        <div class="field"><label>Concepto (obligatorio)</label><input type="text" id="rConcepto" placeholder="Ej. pago a proveedor" /></div>
        <button class="btn btn-lg" id="btnRetiro">Registrar retiro</button>
        <div style="border-top:1px solid var(--border);margin:18px 0;padding-top:18px">
          <div class="card-title">Cerrar turno</div>
          <div class="field"><label>Efectivo contado físicamente</label><input type="number" id="cContado" placeholder="0.00" /></div>
          <button class="btn btn-primary btn-lg" id="btnCerrar">Cerrar y cuadrar</button>
          <div id="cierreRes" style="margin-top:10px;font-size:13.5px"></div>
        </div>
      </div>
    </div>`

  $('#btnRetiro').onclick = async () => {
    const monto = Number($('#rMonto').value)
    const concepto = $('#rConcepto').value.trim()
    if (!monto || monto <= 0) return toast('Monto inválido', 'err')
    if (!concepto) return toast('El concepto es obligatorio', 'err')
    await poner(STORES.caja, { id: id(), turno_id: S.turno.id, tipo: 'retiro', monto, concepto, en: hoyISO() })
    toast('Retiro registrado', 'ok')
    renderCaja()
  }
  $('#btnCerrar').onclick = async () => {
    const contado = Number($('#cContado').value) || 0
    const diferencia = contado - esperado
    const res = $('#cierreRes')
    if (Math.abs(diferencia) < 0.01) {
      res.innerHTML = '<span style="color:var(--ok);font-weight:600">✓ Cuadre exacto. Diferencia S/ 0.00</span>'
    } else {
      res.innerHTML = `<span style="color:var(--danger);font-weight:600">Diferencia: ${money(diferencia)} ${diferencia < 0 ? '(faltante)' : '(sobrante)'}</span>`
    }
    S.turno.estado = 'cerrado'
    S.turno.cierre_en = hoyISO()
    S.turno.monto_contado = contado
    S.turno.monto_esperado = esperado
    S.turno.diferencia = diferencia
    await poner(STORES.turnos, S.turno)
    setTimeout(() => { S.turno = null; toast('Turno cerrado', 'ok'); S.pantalla = 'pos'; renderApp() }, 1800)
  }
}

// ══════════════════════════════════════════════════════════════
// USUARIOS
// ══════════════════════════════════════════════════════════════
async function renderUsuarios() {
  const cont = $('#pantalla')
  const usuarios = await listar(STORES.usuarios)
  const secundarios = usuarios.filter((u) => !u.es_dueno)

  cont.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <div class="card-title" style="margin:0">Usuarios del sistema</div>
        <button class="btn btn-primary" id="btnNuevoUser">+ Nuevo usuario</button>
      </div>
      <table><thead><tr><th>Nombre</th><th>Rol</th><th>Acceso</th><th></th></tr></thead>
      <tbody>
        <tr><td style="font-weight:600">${S.usuario.nombre}</td><td>Dueño</td><td><span class="pill pill-info">Acceso total</span></td><td></td></tr>
        ${secundarios.map((u) => `<tr>
          <td style="font-weight:600">${u.nombre}</td><td>${u.etiqueta_rol}</td>
          <td><span class="pill pill-ok">${u.activo ? 'Activo' : 'Inactivo'}</span></td>
          <td class="num"><button class="btn" data-edit="${u.id}" style="padding:6px 10px">Permisos</button></td>
        </tr>`).join('')}
      </tbody></table>
      ${secundarios.length === 0 ? '<div class="empty">Aún no has creado usuarios adicionales. El cajero podrá vender con permisos limitados que tú defines.</div>' : ''}
    </div>`

  $('#btnNuevoUser').onclick = () => modalUsuario()
  cont.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => modalUsuario(secundarios.find((u) => u.id === b.dataset.edit))
  })
}

function modalUsuario(usuario = null) {
  const editar = !!usuario
  const p = usuario?.permisos || {}
  const modal = document.createElement('div')
  modal.className = 'modal-bg show'
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-title">${editar ? 'Permisos de ' + usuario.nombre : 'Nuevo usuario'}</div>
      ${editar ? '' : `
        <div class="field"><label>Nombre</label><input type="text" id="uNombre" placeholder="Ej. María" /></div>
        <div class="row">
          <div class="col field"><label>Puesto</label><input type="text" id="uRol" placeholder="cajero" value="cajero" /></div>
          <div class="col field"><label>PIN (4 dígitos)</label><input type="text" id="uPin" placeholder="1234" maxlength="6" /></div>
        </div>`}
      <div style="margin:10px 0"><div class="card-title">¿Qué puede hacer?</div>
        <div class="perm-row"><span class="perm-label">Ver precio de costo</span><label class="toggle"><input type="checkbox" id="permCosto" ${p.ver_precio_costo ? 'checked' : ''}><span class="toggle-track"></span></label></div>
        <div class="perm-row"><span class="perm-label">Ver reportes</span><label class="toggle"><input type="checkbox" id="permReportes" ${p.ver_reportes ? 'checked' : ''}><span class="toggle-track"></span></label></div>
        <div class="perm-row"><span class="perm-label">Acceso a almacén</span><label class="toggle"><input type="checkbox" id="permAlmacen" ${p.acceso_almacen ? 'checked' : ''}><span class="toggle-track"></span></label></div>
        <div class="perm-row"><span class="perm-label">Usar cotizador</span><label class="toggle"><input type="checkbox" id="permCotizar" ${p.acceso_cotizador !== false ? 'checked' : ''}><span class="toggle-track"></span></label></div>
        <div class="perm-row"><span class="perm-label">Puede retirar de caja</span><label class="toggle"><input type="checkbox" id="permRetiro" ${p.puede_retirar_caja ? 'checked' : ''}><span class="toggle-track"></span></label></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="btn btn-primary" id="uGuardar" style="flex:1">${editar ? 'Guardar permisos' : 'Crear usuario'}</button>
        <button class="btn" id="uCancelar" style="flex:1">Cancelar</button>
      </div>
    </div>`
  document.body.appendChild(modal)
  $('#uCancelar', modal).onclick = () => modal.remove()
  modal.onclick = (e) => { if (e.target === modal) modal.remove() }
  $('#uGuardar', modal).onclick = async () => {
    const permisos = {
      ver_precio_costo: $('#permCosto', modal).checked,
      ver_reportes: $('#permReportes', modal).checked,
      acceso_almacen: $('#permAlmacen', modal).checked,
      acceso_cotizador: $('#permCotizar', modal).checked,
      puede_retirar_caja: $('#permRetiro', modal).checked
    }
    if (editar) {
      usuario.permisos = permisos
      await poner(STORES.usuarios, usuario)
      toast('Permisos actualizados', 'ok')
    } else {
      const nombre = $('#uNombre', modal).value.trim()
      const pin = $('#uPin', modal).value.trim()
      if (!nombre) return toast('Escribe el nombre', 'err')
      if (pin.length < 4) return toast('PIN de 4 dígitos mínimo', 'err')
      await poner(STORES.usuarios, {
        id: id(), es_dueno: false, nombre, etiqueta_rol: $('#uRol', modal).value.trim() || 'cajero',
        pin, permisos, activo: true, creado_en: hoyISO()
      })
      toast('Usuario creado', 'ok')
    }
    modal.remove()
    renderUsuarios()
  }
}

// ══════════════════════════════════════════════════════════════
// REPORTES
// ══════════════════════════════════════════════════════════════
async function renderReportes() {
  const cont = $('#pantalla')
  const ventas = (await listar(STORES.ventas)).filter((v) => v.estado === 'completada')
  const ventasHoy = ventas.filter((v) => esHoy(v.vendida_en))
  const totalHoy = ventasHoy.reduce((s, v) => s + v.total, 0)
  const totalMes = ventas.filter((v) => v.vendida_en.slice(0, 7) === new Date().toISOString().slice(0, 7)).reduce((s, v) => s + v.total, 0)

  // top productos
  const conteo = {}
  ventas.forEach((v) => v.items?.forEach((it) => {
    conteo[it.nombre] = (conteo[it.nombre] || 0) + it.cantidad
  }))
  const top = Object.entries(conteo).sort((a, b) => b[1] - a[1]).slice(0, 5)

  cont.innerHTML = `
    <div class="stats">
      <div class="stat"><div class="stat-label">Ventas de hoy</div><div class="stat-value">${money(totalHoy)}</div></div>
      <div class="stat"><div class="stat-label">N° de ventas hoy</div><div class="stat-value">${ventasHoy.length}</div></div>
      <div class="stat"><div class="stat-label">Ventas del mes</div><div class="stat-value">${money(totalMes)}</div></div>
    </div>
    <div class="row">
      <div class="col card">
        <div class="card-title">Ventas de hoy</div>
        ${ventasHoy.length ? `<table><thead><tr><th>Hora</th><th>Vendedor</th><th>Pago</th><th class="num">Total</th></tr></thead><tbody>
          ${ventasHoy.slice().reverse().map((v) => `<tr><td>${new Date(v.vendida_en).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</td><td>${v.usuario_nombre}</td><td><span class="pill pill-info">${v.canal_pago}</span></td><td class="num" style="font-weight:600">${money(v.total)}</td></tr>`).join('')}
        </tbody></table>` : '<div class="empty">Aún no hay ventas hoy.</div>'}
      </div>
      <div class="col card" style="max-width:340px">
        <div class="card-title">Productos más vendidos</div>
        ${top.length ? top.map(([nombre, cant], i) => `<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border)"><span>${i + 1}. ${nombre}</span><span style="font-weight:600">${cant}</span></div>`).join('') : '<div class="empty">Sin datos aún.</div>'}
        <button class="btn btn-lg" id="btnExportar" style="margin-top:14px">Exportar ventas a Excel</button>
      </div>
    </div>`

  $('#btnExportar').onclick = async () => {
    if (ventas.length === 0) return toast('No hay ventas para exportar', 'err')
    const XLSX = await cargarXLSX()
    const filas = ventas.map((v) => ({
      Fecha: new Date(v.vendida_en).toLocaleString('es-PE'), Vendedor: v.usuario_nombre,
      Cliente: v.cliente_nombre || 'Consumidor final', Pago: v.canal_pago,
      Subtotal: v.subtotal.toFixed(2), IGV: v.igv.toFixed(2), Total: v.total.toFixed(2)
    }))
    const ws = XLSX.utils.json_to_sheet(filas)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Ventas')
    XLSX.writeFile(wb, 'ventas-flujopos.xlsx')
    toast('Excel descargado', 'ok')
  }
}

// ══════════════════════════════════════════════════════════════
// INSTALACIÓN PWA
// ══════════════════════════════════════════════════════════════
let deferredPrompt = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e
  $('#installHint').classList.add('show')
})
$('#btnInstall').onclick = async () => {
  if (!deferredPrompt) return
  deferredPrompt.prompt()
  await deferredPrompt.userChoice
  deferredPrompt = null
  $('#installHint').classList.remove('show')
}
window.addEventListener('appinstalled', () => $('#installHint').classList.remove('show'))

// registrar service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}

// ── Arranque ──
arrancar()
