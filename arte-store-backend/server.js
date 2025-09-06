import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

dotenv.config()

const app = express()
const port = Number(process.env.PORT || 4000)
const origin = process.env.ORIGIN || '*'
const prisma = new PrismaClient()

app.use(cors({ origin, credentials: true }))
// Basic in-memory rate limiter (per IP)
const RATE_WINDOW_MS = 60_000
const RATE_MAX = 120
const buckets = new Map()
app.use((req, res, next) => {
  try {
    const ip = req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    let b = buckets.get(ip)
    if (!b || (now - b.ts) > RATE_WINDOW_MS) { b = { ts: now, n: 0 }; buckets.set(ip, b) }
    b.n++
    if (b.n > RATE_MAX) return res.status(429).json({ error: 'Too many requests' })
  } catch {}
  next()
})
app.use(express.json({ limit: '15mb' }))
// Serve uploads statically
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uploadsDir = path.join(__dirname, 'public', 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', immutable: true }))

// Helpers
function mapProduct(p) {
  return {
    id: p.id,
    title: p.title,
    desc: p.desc,
    category: p.category,
    subcategory: p.subcategory,
    price: Math.round(p.priceCents / 1000),
    size: p.size,
    image: p.image || undefined,
    stock: p.stock,
  }
}

// GET /api/products
app.get('/api/products', async (req, res) => {
  const { category = '', subcategory = '', q = '', priceMin, priceMax } = req.query
  const where = {}
  if (category) where.category = String(category)
  if (subcategory) where.subcategory = String(subcategory)
  if (q) where.OR = [{ title: { contains: String(q) } }, { desc: { contains: String(q) } }]
  if (priceMin || priceMax) {
    where.priceCents = {}
    if (priceMin) where.priceCents.gte = Math.max(0, Number(priceMin) || 0) * 1000
    if (priceMax) where.priceCents.lte = Math.max(0, Number(priceMax) || 0) * 1000
  }
  try {
    const list = await prisma.product.findMany({ where, orderBy: { createdAt: 'desc' } })
    res.json({ items: list.map(mapProduct) })
  } catch (e) {
    res.status(500).json({ error: 'No se pudo consultar productos', details: e?.message || String(e) })
  }
})

// ADMIN: CRUD productos
app.post('/api/admin/products', requireAdmin, async (req, res) => {
  const { id, title, desc, category, subcategory, price, size, image, stock } = req.body || {}
  if (!id || !title || !desc || !category || !subcategory || !size) return res.status(400).json({ error: 'Campos requeridos' })
  try {
    const exists = await prisma.product.findUnique({ where: { id } })
    if (exists) return res.status(409).json({ error: 'ID ya existe' })
    const created = await prisma.product.create({
      data: { id, title, desc, category, subcategory, priceCents: Math.max(0, Math.round(Number(price||0)*1000)), size, image: image || null, stock: Math.max(0, Number(stock||0)) },
    })
    res.json({ ok: true, id: created.id })
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) })
  }
})

app.get('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const p = await prisma.product.findUnique({ where: { id: req.params.id } })
    if (!p) return res.status(404).json({ error: 'No encontrado' })
    res.json(mapProduct(p))
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) })
  }
})

app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
  const { title, desc, category, subcategory, price, size, image, stock } = req.body || {}
  const data = {
    ...(title != null && { title }),
    ...(desc != null && { desc }),
    ...(category != null && { category }),
    ...(subcategory != null && { subcategory }),
    ...(price != null && { priceCents: Math.max(0, Math.round(Number(price||0)*1000)) }),
    ...(size != null && { size }),
    ...(image !== undefined && { image }),
    ...(stock != null && { stock: Math.max(0, Number(stock||0)) }),
  }
  try {
    const updated = await prisma.product.update({ where: { id: req.params.id }, data })
    res.json({ ok: true, id: updated.id })
  } catch (e) {
    // Si no existe, crearlo
    try {
      const created = await prisma.product.create({ data: { id: req.params.id, title: title ?? 'Sin título', desc: desc ?? '', category: category ?? 'carboncillo', subcategory: subcategory ?? 'religiosos', priceCents: Math.max(0, Math.round(Number(price||0)*1000)), size: size ?? '', image: image ?? null, stock: Math.max(0, Number(stock||0)) } })
      res.json({ ok: true, id: created.id, created: true })
    } catch (e2) {
      res.status(500).json({ error: e2?.message || String(e2) })
    }
  }
})

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } })
    res.json({ ok: true })
  } catch (e) {
    const msg = String(e?.message || '')
    if (msg.toLowerCase().includes('foreign key')) return res.status(409).json({ error: 'No se puede eliminar: en uso por órdenes' })
    res.status(500).json({ error: msg })
  }
})

// POST /api/checkout
app.post('/api/checkout', async (req, res) => {
  const body = req.body || {}
  if (!Array.isArray(body.items) || !body.items.length) return res.status(400).json({ error: 'Carrito vacío' })
  const items = body.items.map(i => ({ id: String(i.id), qty: Math.max(1, Number(i.qty)||1) }))
  try {
    const ids = items.map(i => i.id)
    const dbProducts = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, priceCents: true, stock: true } })
    if (dbProducts.length !== ids.length) return res.status(400).json({ error: 'Producto inválido (DB)' })
    const map = new Map(dbProducts.map(p => [p.id, p]))
    const enriched = items.map(i => { const p = map.get(i.id); return { ...i, price: p.priceCents, title: p.title, stock: p.stock } })
    const insufficient = enriched.filter(i => i.qty > (i.stock || 0))
    if (insufficient.length) return res.status(409).json({ error: 'Sin stock suficiente', items: insufficient.map(i => ({ id: i.id, title: i.title, requested: i.qty, stock: i.stock })) })
    const total = enriched.reduce((a, b) => a + b.price * b.qty, 0)
    const orderId = Date.now().toString(36)
    const mpToken = process.env.MP_ACCESS_TOKEN || ''
    const site = (process.env.ORIGIN || '').replace(/\/$/, '') || ''

    if (mpToken && site) {
      // Crear preferencia de MercadoPago
      const prefBody = {
        items: enriched.map(i => ({
          title: i.title,
          quantity: i.qty,
          currency_id: 'COP',
          unit_price: Math.round(i.price), // precio en COP (sin decimales)
        })),
        back_urls: {
          success: `${site}/checkout/success?orderId=${orderId}`,
          failure: `${site}/checkout/failure?orderId=${orderId}`,
          pending: `${site}/checkout/pending?orderId=${orderId}`,
        },
        auto_return: 'approved',
        external_reference: orderId,
        metadata: { orderId },
        notification_url: `${site}/api/mp/webhook`,
      }
      const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${mpToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(prefBody),
      })
      if (r.ok) {
        const pref = await r.json()
        await prisma.order.create({ data: { id: orderId, provider: 'mp', externalId: pref.id || null, status: 'pending', totalCents: total, currency: 'COP', items: { create: enriched.map(i => ({ productId: i.id, qty: i.qty, priceCents: i.price, title: i.title })) } } })
        return res.json({ provider: 'mp', orderId, total, currency: 'COP', items: enriched, preferenceId: pref.id, checkoutUrl: pref.init_point || pref.sandbox_init_point || null })
      }
      // Si falla MP, cae al flujo WhatsApp
    }

    // Flujo WhatsApp (fallback): crear orden pendiente sin pasarela
    try {
      await prisma.order.create({ data: { id: orderId, provider: 'whatsapp', status: 'pending', totalCents: total, currency: 'COP', items: { create: enriched.map(i => ({ productId: i.id, qty: i.qty, priceCents: i.price, title: i.title })) } } })
    } catch {}
    return res.json({ provider: 'whatsapp', orderId, total, currency: 'COP', items: enriched, checkoutUrl: null })
  } catch (e) {
    return res.status(500).json({ error: e?.message || String(e) })
  }
})

// MP Webhook
app.post('/api/mp/webhook', async (req, res) => {
  const { topic = 'unknown', type, id: qpId, ['data.id']: dataId } = req.query
  const token = process.env.MP_ACCESS_TOKEN
  let body = null
  try { body = req.body } catch {}
  if (!token) return res.json({ ok: true, skipped: true })
  try {
    let status = 'pending', orderId = null, preferenceId = null
    const headers = { Authorization: `Bearer ${token}` }
    if ((body?.data?.id || dataId) && (String(type||'').includes('payment') || String(topic).includes('payment'))) {
      const payId = body?.data?.id || dataId
      const r = await fetch(`https://api.mercadopago.com/v1/payments/${payId}`, { headers })
      if (r.ok) { const pay = await r.json(); status = pay.status || 'pending'; orderId = pay.metadata?.orderId ?? null; preferenceId = pay.metadata?.preference_id || pay.additional_info?.external_reference || null }
    }
    if (!orderId && (qpId || type === 'merchant_order' || String(topic).includes('merchant_order'))) {
      const moId = qpId
      if (moId) { const r = await fetch(`https://api.mercadopago.com/merchant_orders/${moId}`, { headers }); if (r.ok) { const mo = await r.json(); const approved = (mo.payments||[]).some(p=>p.status==='approved'); const rejected = (mo.payments||[]).every(p=>p.status==='rejected') && (mo.payments||[]).length>0; status = approved?'approved':(rejected?'rejected':'pending'); preferenceId = mo.preference_id || null } }
    }
    let ord = null
    if (orderId) ord = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
    if (!ord && preferenceId) ord = await prisma.order.findFirst({ where: { externalId: preferenceId }, include: { items: true } })
    if (!ord) return res.json({ ok: true, notFound: true })
    if (ord.status === 'approved') return res.json({ ok: true, alreadyApproved: true })
    if (status === 'approved') {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({ where: { id: ord.id }, data: { status: 'approved' } })
        for (const it of ord.items) await tx.product.update({ where: { id: it.productId }, data: { stock: { decrement: it.qty } } })
      })
    } else if (status === 'rejected') {
      await prisma.order.update({ where: { id: ord.id }, data: { status: 'rejected' } })
    } else {
      await prisma.order.update({ where: { id: ord.id }, data: { status: 'pending' } })
    }
    res.json({ ok: true, orderId: ord.id, status })
  } catch (e) {
    res.status(500).json({ ok: false, error: e?.message || String(e) })
  }
})

// GET /api/orders/:id - obtener estado y detalle de una orden
app.get('/api/orders/:id', async (req, res) => {
  try {
    const ord = await prisma.order.findUnique({ where: { id: String(req.params.id) }, include: { items: true } })
    if (!ord) return res.status(404).json({ error: 'Orden no encontrada' })
    return res.json({
      id: ord.id,
      provider: ord.provider,
      externalId: ord.externalId || undefined,
      status: ord.status,
      totalCents: ord.totalCents,
      currency: ord.currency,
      createdAt: ord.createdAt,
      items: ord.items.map(i => ({ id: i.productId, title: i.title, qty: i.qty, priceCents: i.priceCents })),
    })
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) })
  }
})

// Endpoint manual de confirmación en tests
app.post('/api/orders/confirm', async (req, res) => {
  const { orderId, status } = req.body || {}
  if (!orderId || !status) return res.status(400).json({ error: 'orderId y status requeridos' })
  try {
    const ord = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
    if (!ord) return res.status(404).json({ error: 'Orden no encontrada' })
    if (status === 'approved' && ord.status !== 'approved') {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({ where: { id: ord.id }, data: { status: 'approved' } })
        for (const it of ord.items) await tx.product.update({ where: { id: it.productId }, data: { stock: { decrement: it.qty } } })
      })
    } else {
      await prisma.order.update({ where: { id: ord.id }, data: { status } })
    }
    res.json({ ok: true, orderId: ord.id, status })
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) })
  }
})

// Simple upload endpoint: accepts { dataUrl, filename }
app.post('/api/upload', requireAdmin, async (req, res) => {
  try {
    const { dataUrl, filename } = req.body || {}
    if (!dataUrl || typeof dataUrl !== 'string') return res.status(400).json({ error: 'dataUrl requerido' })
    const m = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i)
    if (!m) return res.status(400).json({ error: 'Formato inválido' })
    const ext = m[1].includes('png') ? 'png' : (m[1].includes('webp') ? 'webp' : 'jpg')
    const buf = Buffer.from(m[2], 'base64')
    const safe = String(filename||'upload').replace(/[^a-z0-9_-]/gi,'').slice(0,40) || 'upload'
    const stamp = Date.now().toString(36)
    const outName = `${safe}-${stamp}.${ext}`
    const outPath = path.join(uploadsDir, outName)
    fs.writeFileSync(outPath, buf)
    const publicUrl = `/uploads/${outName}`
    return res.json({ ok: true, url: publicUrl })
  } catch (e) {
    return res.status(500).json({ error: e?.message || String(e) })
  }
})

app.get('/health', (_req, res) => res.json({ ok: true }))

app.listen(port, () => console.log(`API listening on http://localhost:${port}`))
// Basic Auth for admin endpoints
const ADMIN_USER = process.env.ADMIN_USER || ''
const ADMIN_PASS = process.env.ADMIN_PASS || ''
function requireAdmin(req, res, next) {
  if (!ADMIN_USER || !ADMIN_PASS) return res.status(500).json({ error: 'Admin auth no configurada' })
  const hdr = req.headers['authorization'] || ''
  const m = /^Basic\s+(.+)$/.exec(String(hdr))
  if (!m) { res.setHeader('WWW-Authenticate', 'Basic realm="admin"'); return res.status(401).send('Auth requerida') }
  try {
    const [u, p] = Buffer.from(m[1], 'base64').toString('utf8').split(':')
    if (u === ADMIN_USER && p === ADMIN_PASS) return next()
  } catch {}
  res.setHeader('WWW-Authenticate', 'Basic realm="admin"')
  return res.status(401).send('Credenciales inválidas')
}
