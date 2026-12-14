import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { build, loadEnv } from 'vite'
import { paginas } from '../src/data/paginas.js'
import { marca } from '../src/data/seed.js'

const env = loadEnv('production', process.cwd())
const entorno = process.env.VERCEL_ENV
const publico = env.VITE_CATALOGO_PUBLICO === 'true' && (!entorno || entorno === 'production')
const sitio = new URL(env.VITE_SEO_ORIGIN || 'https://catalogo-nuevo-munich.vercel.app')
if (sitio.protocol !== 'https:' || sitio.pathname !== '/' || sitio.search || sitio.hash || sitio.username || sitio.password) {
  throw new Error('VITE_SEO_ORIGIN debe ser un origen HTTPS sin ruta, parámetros ni credenciales.')
}

const dist = 'dist'
await build()
const plantilla = await readFile(join(dist, 'index.html'), 'utf8')

let renderizar = () => ''
if (publico) {
  await build({
    publicDir: false,
    build: { ssr: 'scripts/render.jsx', outDir: 'dist-ssr', emptyOutDir: true },
  })
  const servidor = await import('../dist-ssr/render.js')
  renderizar = servidor.renderizar
}

const escapar = (valor) => valor.replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c])

const absoluta = (ruta) => new URL(ruta, sitio).href
const organizacion = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': absoluta('/#organizacion'),
  name: 'Nuevo Munich',
  legalName: 'Nuevo Munich SRL',
  url: absoluta('/'),
  logo: absoluta(marca.logo),
  sameAs: [marca.web, marca.instagram, marca.facebook],
  telephone: '+54 351 499-8803',
  email: marca.email,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '12 de Octubre 112, Barrio Parque Norte',
    addressLocality: 'Juárez Celman',
    addressRegion: 'Córdoba',
    addressCountry: 'AR',
  },
}

for (const [vista, pagina] of Object.entries(paginas)) {
  const titulo = escapar(pagina.titulo)
  const descripcion = escapar(pagina.descripcion)
  const canonical = escapar(absoluta(pagina.ruta))
  const imagen = escapar(absoluta('/img/marca/hero.webp'))
  const meta = [
    `<title>${titulo}</title>`,
    `<meta name="description" content="${descripcion}" />`,
    `<meta name="robots" content="${publico ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}" />`,
  ]
  if (publico) {
    meta.push(
      `<link rel="canonical" href="${canonical}" />`,
      '<meta property="og:type" content="website" />',
      '<meta property="og:locale" content="es_AR" />',
      '<meta property="og:site_name" content="Nuevo Munich" />',
      `<meta property="og:title" content="${titulo}" />`,
      `<meta property="og:description" content="${descripcion}" />`,
      `<meta property="og:url" content="${canonical}" />`,
      `<meta property="og:image" content="${imagen}" />`,
      '<meta property="og:image:alt" content="Fiambres artesanales Nuevo Munich" />',
      '<meta name="twitter:card" content="summary_large_image" />',
    )
    if (vista === 'inicio') {
      const json = JSON.stringify(organizacion).replace(/</g, '\\u003c')
      meta.push(`<script type="application/ld+json">${json}</script>`)
    }
  }

  const destino = join(dist, pagina.ruta.slice(1), 'index.html')
  await mkdir(dirname(destino), { recursive: true })
  const html = publico ? renderizar(vista) : ''
  await writeFile(destino, plantilla.replace(/<!-- seo -->[\s\S]*?<!-- fin seo -->/, () => meta.join('\n    ')).replace('<!-- app -->', () => html))
}

const robots = ['User-agent: *', 'Disallow: /api/']
if (publico) {
  const urls = Object.values(paginas).map(({ ruta }) => `  <url><loc>${escapar(absoluta(ruta))}</loc></url>`)
  await writeFile(join(dist, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n'))
  robots.push(`Sitemap: ${absoluta('/sitemap.xml')}`)
}
await writeFile(join(dist, 'robots.txt'), robots.join('\n') + '\n')
