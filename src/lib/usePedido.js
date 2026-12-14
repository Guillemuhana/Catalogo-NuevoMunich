import { presentacionesCaja } from '../data/presentacionesCaja'
import { useEffect, useState } from 'react'
import { categorias, marca } from '../data/seed'
import { pesos, precioCaja, subtotalCaja } from './preciosCaja'

const KEY = 'nm-pedido-v2'
const leer = () => {
  try { return (JSON.parse(localStorage.getItem(KEY)) || []).map(i => {
    if (!i.deCaja || !presentacionesCaja.has(i.slug)) return i
    const presentacion = presentacionesCaja.get(i.slug)
    return { ...i, presentacion, id: i.slug + '::' + presentacion + '::caja' }
  }) } catch { return [] }
}

export function usePedido() {
  const [items, setItems] = useState(leer)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* sin storage */ }
  }, [items])

  const id = (slug, pres) => `${slug}::${pres || ''}`

  const agregar = (producto, presentacion, cantidad = 1, { deCaja = false } = {}) =>
    setItems((prev) => {
      const k = id(producto.slug, presentacion) + (deCaja ? '::caja' : '')
      const ex = prev.find((i) => i.id === k)
      if (ex) return prev.map((i) => (i.id === k ? { ...i, cantidad: i.cantidad + cantidad } : i))
      return [...prev, { id: k, slug: producto.slug, nombre: producto.nombre, categoria: producto.categoria, imagen_url: producto.imagen_url, presentacion, cantidad, deCaja, surtidoCaja: producto.surtidoCaja }]
    })

  const cambiar = (k, delta) =>
    setItems((prev) => prev.flatMap((i) => (i.id !== k ? [i] : i.cantidad + delta <= 0 ? [] : [{ ...i, cantidad: i.cantidad + delta }])))

  const vaciar = () => setItems([])
  const total = items.reduce((a, i) => a + i.cantidad, 0)

  return { items, agregar, cambiar, vaciar, total }
}

// Por defecto va a ventas; el pedido armado y el chat van al asistente virtual.
export function linkWhatsApp(texto, numero = marca.whatsapp) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

// Mensaje del pedido, agrupado por categoría en el orden del catálogo.
export function mensajePedido(items, { nombre = '', email = '', telefono = '', tipo = '', razonSocial = '', cuit = '', entrega = 'Retiro en local', direccion = '', localidad = '', horario = '', comentario = '' } = {}) {
  const grupos = categorias
    .slice()
    .sort((a, b) => a.orden - b.orden)
    .map((c) => ({ titulo: c.nombre, lista: items.filter((i) => i.categoria === c.slug) }))
  const cajas = items.filter((i) => i.surtidoCaja)
  if (cajas.length) grupos.push({ titulo: 'Cajas empresariales', lista: cajas })
  const otros = items.filter((i) => !i.surtidoCaja && !categorias.some((c) => c.slug === i.categoria))
  if (otros.length) grupos.push({ titulo: 'Otros', lista: otros })

  const detalle = grupos
    .filter((g) => g.lista.length)
    .map((g) => `*${g.titulo.toUpperCase()}*\n${g.lista.map((i) => {
      if (i.surtidoCaja) return `• ${i.cantidad} × ${i.nombre}\n  Contenido: ${i.surtidoCaja.join(', ')}`
      return `• ${i.cantidad} × ${i.nombre}${i.presentacion ? ` (${i.presentacion})` : ''}${i.modeloCaja ? ` · ${i.modeloCaja}` : ''}${i.deCaja && precioCaja(i.slug) !== null ? ` · ${pesos(precioCaja(i.slug) * i.cantidad)}` : ''}`
    }).join('\n')}`)
    .join('\n\n')

  const unidades = items.reduce((a, i) => a + i.cantidad, 0)
  const soloCaja = items.length > 0 && items.every((i) => i.deCaja)
  const hayEmpresarial = cajas.length > 0 || items.some((i) => i.modeloCaja)
  const etiquetaImporte = hayEmpresarial ? 'Subtotal de productos de las cajas' : soloCaja ? (entrega === 'Delivery' ? 'Total de productos' : 'Total a pagar') : 'Subtotal de la caja'
  const t = (v) => String(v || '').trim()
  const lineas = [
    '🛒 *NUEVO PEDIDO · CATÁLOGO WEB*',
    '',
    t(nombre) ? `👤 *Cliente:* ${t(nombre)}` : false,
    tipo === 'Comercio' && t(razonSocial) ? `🏪 *Comercio:* ${t(razonSocial)}${t(cuit) ? ` · CUIT ${t(cuit)}` : ''}` : false,
    t(telefono) ? `📱 *WhatsApp:* ${t(telefono)}` : false,
    t(email) ? `✉️ *Email:* ${t(email)}` : false,
    `📦 *Entrega:* ${entrega}`,
    entrega === 'Delivery' && t(direccion) ? `📍 *Dirección:* ${[t(direccion), t(localidad)].filter(Boolean).join(', ')}` : false,
    t(horario) ? `🕒 *Horario preferido:* ${t(horario)}` : false,
    '',
    detalle,
    '',
    `🧾 *Total:* ${unidades} ${unidades === 1 ? 'unidad' : 'unidades'} en ${items.length} ${items.length === 1 ? 'producto' : 'productos'}`,
    items.some((i) => i.deCaja) && `*${etiquetaImporte}:* ${pesos(subtotalCaja(items))}`,
    hayEmpresarial && 'Precio final de la caja empresarial a confirmar.',
    (hayEmpresarial || items.some((i) => i.deCaja)) && entrega === 'Delivery' && 'Costo de envío a confirmar.',
    t(comentario) ? `📝 *Comentarios:* ${t(comentario)}` : false,
    '',
    soloCaja ? '¿Me confirman disponibilidad? Gracias.' : '¿Me confirman disponibilidad y precio? Gracias.',
  ]
  return lineas.filter((l) => l !== false && l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n')
}
