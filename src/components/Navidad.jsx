import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, Check, Gift, Sparkles } from 'lucide-react'
import ProductImage from './ProductImage'
import { marca } from '../data/seed'

const ideas = [
  { id: 'picada', titulo: 'Para la picada', slug: 'salames-salame-tipo-colonia', x: 48, y: 26, color: '#b93450' },
  { id: 'mesa', titulo: 'Para la mesa', slug: 'feteados-jamon-tipo-bavaro-cocido', x: 40, y: 39, color: '#cf9534' },
  { id: 'ahumado', titulo: 'Un toque ahumado', slug: 'especialidades-kassler', x: 59, y: 40, color: '#227e68' },
  { id: 'brindis', titulo: 'Para el brindis', slug: 'feteados-bondiola', x: 33, y: 55, color: '#2589ac' },
  { id: 'caja', titulo: 'Un regalo a tu gusto', x: 50, y: 53, color: '#b93450' },
  { id: 'copetin', titulo: 'Para el copetín', slug: 'salchichas-salchicha-tipo-viena-copetin', x: 67, y: 56, color: '#cf9534' },
  { id: 'especias', titulo: 'Para los que prefieren el picante', slug: 'salames-salame-pepperoni', x: 37, y: 70, color: '#227e68' },
  { id: 'clasico', titulo: 'Un clásico para compartir', slug: 'especialidades-cracovia', x: 61, y: 71, color: '#a84faa' },
]

const luces = [
  [50, 12], [46, 24], [55, 28], [41, 36], [50, 40], [59, 38],
  [35, 49], [45, 51], [56, 50], [64, 54], [31, 61], [40, 65],
  [50, 60], [58, 66], [68, 64], [33, 74], [46, 73], [56, 77], [65, 75],
  [50, 19], [53, 32], [46, 45], [63, 47], [28, 65], [73, 72], [42, 79], [65, 81],
]
const coloresLuces = ['#ffd477', '#ff7589', '#80eed2', '#a4d8ff']

export default function Navidad({ productos, onAbrir, onCaja }) {
  const [seleccion, setSeleccion] = useState(null)
  const [abiertos, setAbiertos] = useState([])
  const panel = useRef(null)
  const reducirMovimiento = useReducedMotion()
  const regalos = ideas.map((idea) => ({
    ...idea,
    producto: productos.find((producto) => producto.slug === idea.slug),
  })).filter((idea) => !idea.slug || idea.producto)
  const elegido = regalos.find((regalo) => regalo.id === seleccion)

  useEffect(() => {
    if (!seleccion || window.matchMedia('(min-width: 1024px)').matches) return
    panel.current?.scrollIntoView({ block: 'nearest', behavior: reducirMovimiento ? 'instant' : 'smooth' })
  }, [seleccion, reducirMovimiento])

  return (
    <section id="navidad" aria-labelledby="navidad-titulo"
      className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 md:mt-16 lg:px-8">
      <div className="grid overflow-hidden rounded-3xl border border-[#d7bd7f]/25 bg-[#10221a] lg:grid-cols-[1fr_1.05fr] lg:grid-rows-[1fr_auto]">
        <div className="bg-[radial-gradient(ellipse_at_top_left,#234133,transparent_75%)] px-6 pt-9 pb-6 sm:px-12 lg:flex lg:flex-col lg:justify-end lg:pt-14">
          <h2 id="navidad-titulo" className="max-w-[10ch] font-display text-[clamp(3.25rem,7vw,6.5rem)] leading-[.85] text-crema">
            Navidad <span className="block text-[#efd089]">Nuevo Munich</span>
          </h2>
          <p className="mt-5 max-w-sm text-base text-crema/80 sm:text-lg">
            Cada bolita esconde una sorpresa. Tocá los adornos para descubrir los sabores de las fiestas.
          </p>
          <p className="mt-4 flex items-center gap-2 text-sm font-bold text-[#efd089]">
            <Sparkles size={16} aria-hidden /> {abiertos.length} de {regalos.length} sorpresas abiertas
          </p>
        </div>

        <div className="relative isolate aspect-[4/5] min-w-0 self-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <img src="/img/arbol-navidad.webp" alt="Árbol de Navidad con luces doradas y regalos"
            width="900" height="1125" loading="lazy" decoding="async"
            className="h-full w-full object-cover" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {luces.map(([x, y], i) => (
              <span key={x + '-' + y} className={`navidad-luz ${i % 6 === 0 ? 'navidad-luz--destello' : ''}`}
                style={{ left: `${x}%`, top: `${y}%`, color: coloresLuces[i % coloresLuces.length],
                  animationDuration: `${2.4 + (i % 5) * .55}s`, animationDelay: `-${(i % 7) * .45}s` }} />
            ))}
          </div>
          <div role="group" aria-label="Sorpresas del árbol" className="pointer-events-none absolute inset-0">
            {regalos.map((regalo) => {
              const abierto = abiertos.includes(regalo.id)
              return (
                <button key={regalo.id} type="button" aria-pressed={seleccion === regalo.id}
                  aria-label={`${regalo.titulo}${abierto ? ', sorpresa abierta' : ''}`} aria-controls="navidad-regalo"
                  onClick={() => {
                    setSeleccion(regalo.id)
                    setAbiertos((actuales) => actuales.includes(regalo.id) ? actuales : [...actuales, regalo.id])
                  }}
                  className="navidad-bolita pointer-events-auto"
                  style={{ left: `${regalo.x}%`, top: `${regalo.y}%`, '--navidad-bolita': regalo.color }}>
                  {abierto ? <Check size={17} aria-hidden /> : <Gift size={17} aria-hidden />}
                </button>
              )
            })}
          </div>
        </div>

        <div id="navidad-regalo" ref={panel} className="px-6 pt-5 pb-8 sm:px-12 lg:col-start-1 lg:row-start-2 lg:min-h-49 lg:pb-12">
          <div role="status" className="sr-only">
            {elegido && (elegido.producto?.nombre || 'Armá tu caja de Navidad')}
          </div>
          {elegido && (
            <motion.div key={elegido.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-4 rounded-2xl border border-[#d7bd7f]/30 bg-[#182d23] p-4">
              <div className="h-[4.25rem] w-[4.25rem] shrink-0 overflow-hidden rounded-lg bg-[#0d1e16] sm:h-20 sm:w-20">
                {elegido.producto ? <ProductImage producto={elegido.producto} mini /> :
                  <img src={marca.logo} alt="" className="h-full w-full object-contain p-2" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#efd089]">{elegido.titulo}</p>
                <h3 className="font-display text-2xl leading-tight text-crema">
                  {elegido.producto?.nombre || 'Armá tu caja de Navidad'}
                </h3>
                <button type="button" onClick={elegido.producto ? () => onAbrir(elegido.producto) : onCaja}
                  className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-bold text-[#efd089] hover:underline focus-visible:outline-2 focus-visible:outline-[#efd089]">
                  {elegido.producto ? 'Ver producto' : 'Elegir productos'} <ArrowUpRight size={16} aria-hidden />
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  )
}
