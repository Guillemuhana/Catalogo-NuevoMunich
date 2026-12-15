const surtidoStandard = [
  { nombre: 'Salame tipo Colonia', slug: 'salames-salame-tipo-colonia' },
  { nombre: 'Bondiola', slug: 'feteados-bondiola' },
  { nombre: 'Jamón tipo bávaro cocido', slug: 'feteados-jamon-tipo-bavaro-cocido' },
  { nombre: 'Lomo horneado y ahumado a las finas hierbas', slug: 'feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas' },
  { nombre: 'Cracovia', slug: 'especialidades-cracovia' },
]

export const embutidosCajaMadera = [
  surtidoStandard[1],
  { nombre: 'Lomo', slug: surtidoStandard[3].slug },
]
export const salameCajaMadera = surtidoStandard[0]
export const imagenCajaMadera = {
  'feteados-bondiola': 'img/marca/caja-experiencia-bondiola.webp',
  'feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas': 'img/marca/caja-experiencia-lomo.webp',
}

export const opcionesCajaEmpresarial = [
  { id: 'standard', nombre: 'Caja Navideña Standard', contenido: 'Contiene 5 productos.', surtido: surtidoStandard },
  { id: 'madera', nombre: 'Caja Navideña de madera con tapa de vidrio', contenido: 'Contiene un vino de calidad, un salame y un embutido (bondiola o lomo).' },
  { id: 'premium', nombre: 'Caja Navideña Premium de madera con tapa de vidrio', contenido: 'Contiene 7 productos.', surtido: [
    ...surtidoStandard,
    { nombre: 'Kassler', slug: 'especialidades-kassler' },
    { nombre: 'Panceta horneada y ahumada', slug: 'especialidades-panceta-horneada-y-ahumada' },
  ] },
]

export const compartimentosPremium = [
  { left: '44.6%', top: '49.5%', width: '10.8%', height: '47%', rotate: '90deg', zIndex: 1 },
  { left: '29.5%', top: '41%', width: '13%', height: '28%' },
  { left: '42.5%', top: '40%', width: '14%', height: '13.5%' },
  { left: '42.5%', top: '55%', width: '14%', height: '14%' },
  { left: '58.5%', top: '42%', width: '10.5%', height: '27%' },
  { left: '70.5%', top: '42%', width: '12.5%', height: '27%' },
  { left: '16.5%', top: '40%', width: '13.5%', height: '29%' },
]
