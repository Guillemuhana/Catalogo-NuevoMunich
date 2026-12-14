// Avisa al chatbot / CRM (webhook de n8n) que entró un pago.
// Nunca lanza errores ni demora el cobro: si n8n está caído, el pago sigue igual.
export async function avisarChatbot(pedido, { url, secreto, fetchImpl = fetch, timeoutMs = 3000 } = {}) {
  if (!url) return { enviado: false, motivo: 'sin N8N_PEDIDOS_WEBHOOK_URL' }
  try {
    const r = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(secreto ? { 'X-Tienda-Secreto': secreto } : {}) },
      body: JSON.stringify({
        evento: 'pago_aprobado',
        pedido_id: pedido.id,
        total: pedido.total,
        cliente: pedido.cliente,
        items: pedido.items ?? [],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    return { enviado: r.ok, status: r.status }
  } catch (e) {
    return { enviado: false, motivo: e.message }
  }
}
