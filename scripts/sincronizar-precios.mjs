// Operación manual de una sola lista. Nunca se ejecuta en el build habitual.
import { createClient } from '@supabase/supabase-js'
import { preciosCatalogo } from '../src/data/preciosCatalogo.js'

export async function sincronizar(db, aplicar = false) {
  const leer = async () => {
    const { data, error } = await db.from('tienda_precios').select('slug,precio').in('slug', [...preciosCatalogo.keys()])
    if (error) throw Error('No se pudo verificar tienda_precios')
    const actual = new Map(data.map(f => [f.slug, Number(f.precio)]))
    if (actual.size !== 39 || data.length !== 39 || preciosCatalogo.size !== 39) throw Error('Se esperaban 39 productos')
    const pendientes = []
    for (const [slug, precio] of preciosCatalogo) {
      if (actual.get(slug) === precio) continue
      if (actual.get(slug) !== 1500 || precio <= 1500) throw Error('Precio inesperado en ' + slug)
      pendientes.push([slug, precio])
    }
    return pendientes
  }
  const pendientes = await leer()
  if (!aplicar) return pendientes.length
  for (const precio of new Set(pendientes.map(([, p]) => p))) {
    const slugs = pendientes.filter(([, p]) => p === precio).map(([slug]) => slug)
    const { error, data } = await db.from('tienda_precios').update({ precio })
      .eq('precio', 1500).in('slug', slugs).select('slug')
    if (error || data.length !== slugs.length) throw Error('Revisar la actualización de ' + slugs.join(', '))
  }
  if ((await leer()).length) throw Error('Quedan precios de prueba')
  return pendientes.length
}

if (process.argv[2] === '--aplicar-lista-20261210') {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
  if (process.env.VERCEL_ENV !== 'preview' || !SUPABASE_SERVICE_ROLE_KEY ||
      new URL(SUPABASE_URL).origin !== 'https://sxfnqucwcteiligdtehq.supabase.co') throw Error('Entorno incorrecto')
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const cambios = await sincronizar(db, true)
  console.log('Precios actualizados: ' + cambios + '. Verificados: 39.')
}
