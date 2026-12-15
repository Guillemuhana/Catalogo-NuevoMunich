/** Precios en pesos, por slug y nombre exacto de presentación. Usar '' si no tiene presentación. */
export const PRODUCTO_PRUEBA_PAGO = {
  slug: 'producto-prueba-100',
  nombre: 'TEST - Producto de prueba ($100)',
  presentacion: 'Unidad de prueba',
  precio: 100,
}

export const precios = {
  [PRODUCTO_PRUEBA_PAGO.slug]: { [PRODUCTO_PRUEBA_PAGO.presentacion]: PRODUCTO_PRUEBA_PAGO.precio },
  'caja-empresarial-standard': { '': 40000 },
  'caja-empresarial-premium': { '': 60000 },
  'caja-empresarial-madera-feteados-bondiola': { '': 50000 },
  'caja-empresarial-madera-feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas': { '': 50000 },
  'feteados-bondiola': { '100 g aprox. · al vacío': 10000 },
  'feteados-arrollado-de-pollo': { '100 g aprox. · al vacío': 8000 },
  'feteados-panceta-cocida-ahumada-salada': { '100 g aprox. · al vacío': 10000 },
  'feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas': { '100 g aprox. · al vacío': 12000 },
  'feteados-lomo-de-cerdo-cocido': { '100 g aprox. · al vacío': 10000 },
  'feteados-jamon-tipo-bavaro-cocido': { '100 g aprox. · al vacío': 10000 },
  'feteados-jamon-cocido': { '100 g aprox. · al vacío': 10000 },
  'feteados-jamon-tipo-asado': { '100 g aprox. · al vacío': 10000 },
  'feteados-arrollado-criollo': { '100 g aprox. · al vacío': 9000 },
  // Importes provisorios hasta confirmar pesos y presentaciones con Cristian.
  'jamones-jamon-cocido-con-cuero': { 'Unidad · 2,5 kg aprox.': 80000 },
  'jamones-jamon-tipo-asado': { 'Unidad · 2,5 kg aprox.': 80000 },
  'jamones-jamon-cocido-tipo-bavaro': { 'Unidad · 800 g aprox.': 40000 },
  'arrollados-arrollado-de-pollo': { 'Unidad · 1,6 kg': 45000 },
  'arrollados-arrollado-criollo': { 'Unidad · 1,6 kg': 45000 },
  'arrollados-matambre-arrollado': { 'Unidad · 1,6 kg': 50000 },
  'linea-ogianco-arrollado-de-pollo-ogianco': { 'Unidad · 1,6 kg': 35000 },
  'linea-ogianco-matambre-arrollado-ogianco': { 'Unidad · 1,6 kg': 40000 },
  'salames-salame-tipo-colonia': { 'Unidad · aprox. 200 g': 20000, 'Unidad · al vacío': 25000 },
  'especialidades-leberwurst': { 'Fracción · 200 g': 9000 },
  'jamones-lomo-de-cerdo-horneado-y-ahumado': {
    'Fracción · 250 g': 20000,
    'Unidad · 900 g': 80000,
    'Fracción · finas hierbas': 22000,
    'Pieza entera · finas hierbas': 85000,
  },
  'salames-salame-holstein-ahumado-picado-fino': { 'Fracción · 200 g': 15000 },
  'salames-salame-tipo-alpino-ahumado-picado-grueso': { 'Fracción · 200 g': 15000 },
  'salames-salame-pepperoni': { 'Unidad · aprox. 200 g': 18000 },
  'linea-ogianco-salchicha-tipo-viena-ogianco-10-cm': { '6 unidades · 200 g': 8000 },
  'linea-ogianco-salchicha-tipo-viena-ogianco-23-cm': { '5 unidades · 400 g': 10000 },
  'salchichas-salchicha-tipo-hungara-copetin': { '10 unidades · 180 g': 9000 },
  'salchichas-salchicha-tipo-viena-copetin': { '10 unidades · 180 g': 8000 },
  'salchichas-salchicha-tipo-frankfurt': { '3 unidades · 280 g': 13000 },
  'salchichas-salchicha-tipo-knackwurst': { '3 unidades · 320 g': 11000 },
  'salchichas-salchicha-tipo-hungara': { '3 unidades · 310 g': 14000 },
  'salchichas-salchicha-tipo-weisswurst': { '3 unidades · 320 g': 14000 },
  'salchichas-salchicha-tipo-viena': { '3 unidades · 300 g': 12000 },
  'salchichas-rosca-polaca': { 'Unidad · 280 g': 15000 },
  'especialidades-bondiola': { 'Pieza entera · venta al peso': 20000 },
  'especialidades-cracovia': { 'Unidad · 1,6 kg (para fetear)': 45000 },
  'especialidades-leberkase': { 'Unidad · 1,3 kg': 38000 },
  'especialidades-kassler': { '2 unidades · 300 g': 20000 },
  'especialidades-panceta-horneada-y-ahumada': { 'Fracción · 200 g': 15000 },
  'especialidades-salchichon-ahumado': { 'Unidad · 1,5 kg': 32000 },
}

export function presentacionesDeVenta({ slug, presentaciones = [] }) {
  const conPrecio = Object.hasOwn(precios, slug) ? Object.keys(precios[slug]) : []
  return [...new Set([...conPrecio.filter(Boolean), ...(presentaciones ?? [])])]
}

const codigosPostalesPunilla = [
  '5105', '5145', '5151', '5152', '5153', '5155', '5158', '5162', '5164',
  '5166', '5168', '5172', '5174', '5176', '5178', '5182', '5184', '5225', '5282',
]

export const ZONAS_ENTREGA = [
  { zona: 'Córdoba Capital', codigosPostales: '5000–5022', plazo: '72 horas' },
  { zona: 'Punilla', codigosPostales: codigosPostalesPunilla.join(', '), plazo: 'Hasta 15 días, según día de reparto' },
  { zona: 'Villa María', plazo: '15 días' },
]

/** Códigos postales y plazos de entrega gratis confirmados por Nuevo Munich. */
export const plazosEntrega = Object.fromEntries([
  ...Array.from({ length: 23 }, (_, i) => [String(5000 + i), '72 horas']),
  ...codigosPostalesPunilla.map((cp) => [cp, 'Hasta 15 días, según día de reparto']),
])
