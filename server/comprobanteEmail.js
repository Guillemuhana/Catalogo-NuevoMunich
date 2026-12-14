// Comprobante de pago por correo (Resend). No es una factura fiscal: la factura de ARCA va aparte.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pesos = (n) => `$${Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function armarComprobante(pedido) {
  const filas = (pedido.items ?? []).map((i) =>
    `<tr><td>${i.cantidad} × ${esc(i.nombre)}</td><td align="right">${pesos(i.precio_unitario * i.cantidad)}</td></tr>`).join('')
  return {
    asunto: `Nuevo Munich · Recibimos tu pago (pedido ${pedido.id.slice(0, 8)})`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px">
<h2>¡Gracias, ${esc(pedido.cliente?.nombre || '')}!</h2>
<p>Mercado Pago aprobó tu pago. Te escribimos por WhatsApp para coordinar la entrega.</p>
<table width="100%" cellpadding="6" style="border-collapse:collapse">${filas}
<tr><td><b>Total pagado</b></td><td align="right"><b>${pesos(pedido.total)}</b></td></tr></table>
<p style="color:#666;font-size:12px">Pedido ${esc(pedido.id)}. Este correo es un comprobante de pago, no una factura.</p></div>`,
  }
}

export async function enviarComprobante(pedido, { apiKey, remitente, fetchImpl = fetch } = {}) {
  const para = pedido.cliente?.email
  if (!apiKey || !remitente) return { enviado: false, motivo: 'sin RESEND_API_KEY o EMAIL_REMITENTE' }
  if (!para) return { enviado: false, motivo: 'el cliente no dejó email' }
  const { asunto, html } = armarComprobante(pedido)
  try {
    const r = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `comprobante-${pedido.id}` },
      body: JSON.stringify({ from: remitente, to: [para], subject: asunto, html }),
      signal: AbortSignal.timeout(5000),
    })
    return { enviado: r.ok, status: r.status }
  } catch (e) {
    return { enviado: false, motivo: e.message }
  }
}
