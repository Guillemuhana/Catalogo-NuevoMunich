export const paginas = {
  inicio: {
    ruta: '/',
    titulo: 'Nuevo Munich | Fiambres artesanales de Córdoba',
    descripcion: 'Nuevo Munich elabora fiambres y embutidos artesanales en Córdoba desde 1972. Conocé el catálogo de jamones, salames y salchichas de tradición centroeuropea.',
  },
  catalogo: {
    ruta: '/catalogo/',
    titulo: 'Catálogo de fiambres y embutidos | Nuevo Munich',
    descripcion: 'Explorá los jamones, salames, salchichas, feteados, arrollados y especialidades centroeuropeas de Nuevo Munich. Consultá las presentaciones y descargá el catálogo.',
  },
  recetas: {
    ruta: '/recetas/',
    titulo: 'Recetas con fiambres y embutidos | Nuevo Munich',
    descripcion: 'Descubrí ideas para cocinar con productos Nuevo Munich, desde un guiso de lentejas hasta un desayuno con salchichas.',
  },
  foodtruck: {
    ruta: '/food-truck/',
    titulo: 'Food truck para eventos | Nuevo Munich',
    descripcion: 'Conocé el food truck de Nuevo Munich, explorá sus propuestas gastronómicas y consultá disponibilidad para tu evento.',
  },
  negocios: {
    ruta: '/venta-mayorista/',
    titulo: 'Venta mayorista de fiambres | Nuevo Munich',
    descripcion: 'Contactá al equipo comercial de Nuevo Munich para sumar fiambres y embutidos artesanales a tu negocio.',
  },
  contacto: {
    ruta: '/contacto/',
    titulo: 'Contacto y pedidos en Córdoba | Nuevo Munich',
    descripcion: 'Encontrá el teléfono, correo y WhatsApp de ventas de Nuevo Munich en Juárez Celman, Córdoba.',
  },
}

export function vistaDeRuta(pathname) {
  const ruta = pathname.replace(/\/+$/, '') + '/'
  return Object.keys(paginas).find((vista) => paginas[vista].ruta === ruta)
}
