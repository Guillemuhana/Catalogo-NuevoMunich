import { createClient } from '@supabase/supabase-js'
import * as seed from '../data/seed'
import { presentacionesDeVenta } from '../data/venta'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = url && key ? createClient(url, key) : null

export async function cargarCatalogo() {
  if (!supabase) return { categorias: seed.categorias, productos: seed.productos, origen: 'local' }
  try {
    const [c, p] = await Promise.all([
      supabase.from('categorias').select('*').order('orden'),
      supabase.from('productos').select('*').eq('activo', true).order('orden', { ascending: true }),
    ])
    if (c.error || p.error) throw c.error || p.error
    if (!c.data.length) throw new Error('sin datos')
    const productos = p.data.map((producto) => ({ ...producto, presentaciones: presentacionesDeVenta(producto) }))
    for (const prueba of seed.productos.filter((producto) => producto.soloPrueba)) {
      if (!productos.some((producto) => producto.slug === prueba.slug)) productos.push(prueba)
    }
    return { categorias: c.data, productos, origen: 'supabase' }
  } catch (e) {
    console.warn('[catalogo] usando datos locales:', e.message)
    return { categorias: seed.categorias, productos: seed.productos, origen: 'local' }
  }
}

// Todas las fotos de un producto; la primera es la principal.
const fotosLocales = new Map(seed.productos.map(p => [p.slug, p.imagenes]))
export function fotosDe(p) {
  const fotos = p.imagenes?.length ? p.imagenes : p.imagen_url ? [p.imagen_url] : []
  const locales = fotosLocales.get(p.slug) ?? []
  if (p.slug === 'salchichas-salchicha-tipo-frankfurt') return [...new Set([...locales, ...fotos])]
  return fotos.length ? fotos : locales
}

export function respaldoFoto(event) {
  const img = event.currentTarget
  const src = img.getAttribute('src')
  if (src?.endsWith('-480.webp')) img.src = src.replace('-480.webp', '.webp')
  else if (src?.endsWith('/nuevo.webp')) img.src = src.replace('/nuevo.webp', '/1.webp')
  else return false
  return true
}

// Versión liviana (480 px) para grillas y miniaturas.
export const miniatura = (url = '') => (url.startsWith('img/productos/') ? url.replace(/\.webp$/, '-480.webp') : url)

export const normalizar = (s = '') =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function buscar(productos, q) {
  const t = normalizar(q).trim().split(/\s+/).filter(Boolean)
  if (!t.length) return []
  return productos.filter((p) => {
    const h = normalizar(`${p.nombre} ${p.categoria} ${p.descripcion || ''} ${(p.presentaciones || []).join(' ')}`)
    return t.every((w) => h.includes(w))
  })
}
