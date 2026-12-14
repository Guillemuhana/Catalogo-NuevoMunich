import { createClient } from '@supabase/supabase-js'

// Acceso a Supabase con service_role. Solo se usa en funciones del servidor (carpeta api/).
export function crearRepoSupabase({ url, serviceRoleKey }) {
  if (!url || !serviceRoleKey) throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY')
  const db = createClient(url, serviceRoleKey, { auth: { persistSession: false } })
  const ok = ({ data, error }) => { if (error) throw error; return data }

  return {
    preciosActivos: async () =>
      ok(await db.from('tienda_precios').select('slug, precio').eq('activo', true)),

    preciosPorSlugs: async (slugs) =>
      ok(await db.from('tienda_precios').select('slug, precio, alicuota_iva, activo').in('slug', slugs)),

    // Devuelve { pedido, duplicado }. Si el intento ya existía, trae el pedido original.
    async insertarPedido(pedido, items) {
      const { data, error } = await db.from('tienda_pedidos').insert(pedido).select().single()
      if (error?.code === '23505') {
        const previo = ok(await db.from('tienda_pedidos').select().eq('intento_id', pedido.intento_id).single())
        return { pedido: previo, duplicado: true }
      }
      if (error) throw error
      ok(await db.from('tienda_pedido_items').insert(items.map((i) => ({ ...i, pedido_id: data.id }))))
      return { pedido: data, duplicado: false }
    },

    actualizarPedido: async (id, cambios) =>
      ok(await db.from('tienda_pedidos').update(cambios).eq('id', id).select().single()),

    pedidoPorId: async (id) =>
      ok(await db.from('tienda_pedidos').select('*, items:tienda_pedido_items(slug, nombre, cantidad, precio_unitario)').eq('id', id).maybeSingle()),

    pedidoPorOrden: async (orderId) =>
      ok(await db.from('tienda_pedidos').select('*, items:tienda_pedido_items(slug, nombre, cantidad, precio_unitario)').eq('mp_order_id', orderId).maybeSingle()),

    // true solo para el primer proceso que lo reclama (evita avisos y correos duplicados)
    async reclamarAviso(id) {
      const filas = ok(await db.from('tienda_pedidos').update({ aviso_aprobado_at: new Date().toISOString() })
        .eq('id', id).is('aviso_aprobado_at', null).select('id'))
      return filas.length === 1
    },

    // Devuelve { yaProcesado }.
    async registrarEvento({ request_id, order_id, accion }) {
      const { error } = await db.from('tienda_mp_eventos').insert({ request_id, order_id, accion })
      if (error?.code === '23505') {
        const ev = ok(await db.from('tienda_mp_eventos').select('procesado_at').eq('request_id', request_id).single())
        return { yaProcesado: !!ev.procesado_at }
      }
      if (error) throw error
      return { yaProcesado: false }
    },

    marcarEvento: async (request_id, cambios) =>
      ok(await db.from('tienda_mp_eventos').update(cambios).eq('request_id', request_id)),
  }
}
