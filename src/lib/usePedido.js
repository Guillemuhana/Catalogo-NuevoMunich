import { useCallback, useEffect, useState } from 'react'
import { marca } from '../data/seed'

const KEY = 'nm-pedido-v2'
const leer = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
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

  const vaciar = useCallback(() => setItems([]), [])
  const total = items.reduce((a, i) => a + i.cantidad, 0)

  return { items, agregar, cambiar, vaciar, total }
}

// Por defecto las consultas van a ventas.
export function linkWhatsApp(texto, numero = marca.whatsapp) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

export function consultarEntrega(codigoPostal = '', localidad = '') {
  const zona = [codigoPostal.trim().toUpperCase(), localidad.trim()].filter(Boolean).join(' · ')
  return linkWhatsApp(`¡Hola Nuevo Munich! Quiero consultar si mi zona tiene envío gratis y cuál es el plazo de entrega.${zona ? ` Mi zona es ${zona}.` : ''}`, marca.whatsappBot)
}
