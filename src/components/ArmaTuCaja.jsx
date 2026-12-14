import { presentacionesCaja } from '../data/presentacionesCaja'
import { AnimatePresence, motion, useAnimate, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Award, BadgeCheck, ChevronLeft, ChevronRight, Link2, Minus, PackageCheck, Plus, Star, ThumbsUp, Trash2 } from 'lucide-react'
import { fotosDe, miniatura, respaldoFoto } from '../lib/data'
import { pesos, precioCaja, subtotalCaja } from '../lib/preciosCaja'
import { mostrarPresentacion } from '../lib/presentaciones'
import { marca } from '../data/seed'
import recortes from '../data/recortes.json'
import { Beneficios } from './Estilo'
import CajaRegalo from './CajaRegalo'
import { compartimentosPremium, embutidosCajaMadera, opcionesCajaEmpresarial, salameCajaMadera } from '../data/cajas'

const CLAVE = 'nm-caja-v1'
const conRecorte = new Set(recortes)
const foto = (p) => (conRecorte.has(p.slug) ? `img/caja/${p.slug}.webp` : miniatura(fotosDe(p)[0]))

// Lugares dentro de la caja: primero la fila del fondo, después las de adelante.
// y = dónde apoya la base del producto (en % del alto del escenario).
// luz: los del fondo quedan más en sombra; inclina: los de atrás se apoyan contra la pared.
const FILAS = [
  { y: 48, s: .86, luz: .72, inclina: 16, xs: [26, 39, 52, 65, 77] },
  { y: 55, s: .96, luz: .84, inclina: 8, xs: [22, 36, 50, 64, 78] },
  { y: 62, s: 1.06, luz: .96, inclina: 0, xs: [29, 45, 61, 75] },
]
const LUGARES = FILAS.flatMap((f, n) => f.xs.map((x) => ({ x, y: f.y, s: f.s, luz: f.luz, inclina: f.inclina, fila: n })))
const ALTO = 31 // alto base de cada producto, en % del escenario
const MAX_VISIBLES = LUGARES.length * 2

const giro = (txt) => {
  let h = 0
  for (const c of txt) h = (h * 31 + c.charCodeAt(0)) | 0
  return ((h % 25) + 25) % 25 - 12
}

const leer = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || [] } catch { return [] }
}

// Caja de cartón dibujada en SVG: la parte de atrás va detrás de los productos y el frente delante.
// Luz desde arriba a la izquierda; fibras del cartón, canto corrugado y sombras de contacto.
const KRAFT = (
  <defs>
    <linearGradient id="k-frente" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#d7a56a" /><stop offset=".5" stopColor="#c38d55" /><stop offset="1" stopColor="#9c6935" />
    </linearGradient>
    <linearGradient id="k-frente-luz" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#000" stopOpacity=".28" /><stop offset=".18" stopColor="#000" stopOpacity="0" />
      <stop offset=".8" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".22" />
    </linearGradient>
    <linearGradient id="k-solapa-atras" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stopColor="#a8753f" /><stop offset=".6" stopColor="#c99158" /><stop offset="1" stopColor="#ddae74" />
    </linearGradient>
    <linearGradient id="k-solapa-izq" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0" stopColor="#b17b43" /><stop offset="1" stopColor="#dcaa6e" />
    </linearGradient>
    <linearGradient id="k-solapa-der" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stopColor="#a06c37" /><stop offset="1" stopColor="#c08850" />
    </linearGradient>
    <linearGradient id="k-solapa-frente" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#e2b57c" /><stop offset="1" stopColor="#c9935a" />
    </linearGradient>
    <linearGradient id="k-pared-atras" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#9a6a39" /><stop offset="1" stopColor="#6b4524" />
    </linearGradient>
    <linearGradient id="k-piso" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#5a3a1e" /><stop offset="1" stopColor="#3a2512" />
    </linearGradient>
    <linearGradient id="k-sombra-frente" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#1a0f06" stopOpacity="0" /><stop offset="1" stopColor="#1a0f06" stopOpacity=".55" />
    </linearGradient>
    <radialGradient id="k-brillo" cx=".3" cy=".1" r=".9">
      <stop offset="0" stopColor="#fff3dc" stopOpacity=".28" /><stop offset=".6" stopColor="#fff3dc" stopOpacity="0" />
    </radialGradient>
    {/* Canto corrugado del cartón */}
    <pattern id="k-flauta" width="5" height="5" patternUnits="userSpaceOnUse">
      <rect width="5" height="5" fill="#e9c897" />
      <path d="M0 2.5 Q1.25 0 2.5 2.5 T5 2.5" fill="none" stroke="#a87741" strokeWidth="1" />
    </pattern>
    <filter id="k-textura" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="4" result="fino" />
      <feColorMatrix in="fino" type="matrix" values="0 0 0 0 .25  0 0 0 0 .15  0 0 0 0 .05  0 0 0 .32 -.04" result="motas" />
      <feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="2" seed="9" result="manchas" />
      <feColorMatrix in="manchas" type="matrix" values="0 0 0 0 .3  0 0 0 0 .18  0 0 0 0 .06  0 0 0 .5 -.2" result="tono" />
      <feComposite in="motas" in2="SourceGraphic" operator="in" result="m" />
      <feComposite in="tono" in2="SourceGraphic" operator="in" result="t" />
      <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="t" /><feMergeNode in="m" /></feMerge>
    </filter>
    <filter id="k-desenfoque"><feGaussianBlur stdDeviation="6" /></filter>
    <filter id="k-desenfoque-chico"><feGaussianBlur stdDeviation="1.6" /></filter>
  </defs>
)

// Boca de la caja: atrás 84–316 en y=150, adelante 48–352 en y=200
const SOLAPAS = {
  abierta: {
    izq: '84,150 48,200 8,186 38,118',
    der: '316,150 352,200 392,186 362,118',
    atras: '84,150 316,150 304,70 96,70',
    frente: '48,200 352,200 364,230 36,230',
  },
  cerrada: {
    izq: '84,150 48,200 202,200 200,150',
    der: '316,150 352,200 198,200 200,150',
    atras: '84,150 316,150 334,177 66,177',
    frente: '48,200 352,200 334,177 66,177',
  },
}
const RELLENO = { izq: 'url(#k-solapa-izq)', der: 'url(#k-solapa-der)', atras: 'url(#k-solapa-atras)', frente: 'url(#k-solapa-frente)' }

function CajaAtras({ cerrando }) {
  return (
    <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden>
      {KRAFT}
      {/* Sombra sobre la mesa: amplia y suave, más una de contacto bien pegada */}
      <ellipse cx="206" cy="364" rx="196" ry="20" fill="#000" opacity=".55" filter="url(#k-desenfoque)" />
      <rect x="46" y="356" width="308" height="8" rx="3" fill="#000" opacity=".7" filter="url(#k-desenfoque-chico)" />
      {!cerrando && (
        <g filter="url(#k-textura)">
          <polygon points={SOLAPAS.abierta.atras} fill={RELLENO.atras} />
          <polygon points="96,70 304,70 305,74 95,74" fill="url(#k-flauta)" />
          <polygon points={SOLAPAS.abierta.izq} fill={RELLENO.izq} />
          <polygon points="8,186 38,118 41,119 12,187" fill="url(#k-flauta)" />
          <polygon points={SOLAPAS.abierta.der} fill={RELLENO.der} />
          <polygon points="392,186 362,118 359,119 388,187" fill="url(#k-flauta)" />
          {/* pliegues de las bisagras */}
          <polyline points="84,150 316,150" stroke="#7a5128" strokeWidth="1.2" opacity=".7" />
          <polyline points="84,150 48,200" stroke="#7a5128" strokeWidth="1" opacity=".6" />
          <polyline points="316,150 352,200" stroke="#5c3b1c" strokeWidth="1" opacity=".7" />
        </g>
      )}
      {/* Interior: pared de atrás, paredes laterales y piso con luces distintas */}
      <g filter="url(#k-textura)">
        <polygon points="84,150 316,150 302,177 98,177" fill="url(#k-pared-atras)" />
        <polygon points="84,150 98,177 72,200 48,200" fill="#a9763f" />
        <polygon points="316,150 352,200 328,200 302,177" fill="#5e3d1e" />
        <polygon points="98,177 302,177 328,200 72,200" fill="url(#k-piso)" />
      </g>
      <polygon points="84,150 316,150 312,156 88,156" fill="#000" opacity=".22" />
      <polygon points="84,150 316,150 316,151.5 84,151.5" fill="url(#k-flauta)" />
    </svg>
  )
}

function CajaFrente({ cerrando, total }) {
  const t = { duration: .45, ease: [.6, 0, .3, 1] }
  const orden = ['izq', 'der', 'atras', 'frente']
  return (
    <svg viewBox="0 0 400 400" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      {KRAFT}
      {/* Sombra que la pared de adelante proyecta sobre los productos */}
      {!cerrando && <rect x="50" y="176" width="300" height="25" fill="url(#k-sombra-frente)" />}

      <g filter="url(#k-textura)">
        <rect x="48" y="200" width="304" height="160" fill="url(#k-frente)" />
        <rect x="48" y="200" width="304" height="160" fill="url(#k-frente-luz)" />
        <rect x="48" y="200" width="304" height="160" fill="url(#k-brillo)" />
        {/* aristas verticales del frente */}
        <rect x="48" y="200" width="3" height="160" fill="#f0c993" opacity=".5" />
        <rect x="349" y="200" width="3" height="160" fill="#5a3818" opacity=".45" />
      </g>

      {/* Logo y textos impresos sobre el cartón (tinta absorbida) */}
      <g style={{ mixBlendMode: 'multiply' }} opacity=".9">
        <image href={marca.logo} x="104" y="236" width="192" height="62" />
        <text x="200" y="318" textAnchor="middle" fill="#2a1a0c" fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="12.5" letterSpacing="1.2">ARTESANOS DEL SABOR</text>
        {/* WhatsApp */}
        <g transform="translate(163 323.5)" fill="none" stroke="#2a1a0c" strokeWidth="1.1">
          <circle cx="4" cy="4" r="3.6" /><path d="M1.3 6.9 0.6 8.2 2.1 7.6" fill="#2a1a0c" />
        </g>
        <text x="175" y="330.5" fill="#2a1a0c" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="7.5">3513844802</text>
        {/* Instagram */}
        <g transform="translate(163 334.5)" fill="none" stroke="#2a1a0c" strokeWidth="1.1">
          <rect x=".4" y=".4" width="7.2" height="7.2" rx="2" /><circle cx="4" cy="4" r="1.8" /><circle cx="6" cy="2" r=".4" fill="#2a1a0c" />
        </g>
        <text x="175" y="341.5" fill="#2a1a0c" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="7.5">nuevomunich</text>
        <text x="200" y="354" textAnchor="middle" fill="#2a1a0c" fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="10.5">www.nuevomunich.com.ar</text>
      </g>

      {/* Solapa de adelante doblada hacia el frente, con su sombra */}
      {!cerrando && (
        <g filter="url(#k-textura)">
          <polygon points="36,230 364,230 358,238 42,238" fill="#000" opacity=".25" filter="url(#k-desenfoque-chico)" />
          <polygon points={SOLAPAS.abierta.frente} fill={RELLENO.frente} />
          <polygon points="36,230 364,230 363,233 37,233" fill="url(#k-flauta)" />
          <polyline points="48,200 352,200" stroke="#8a5c2e" strokeWidth="1.3" opacity=".8" />
        </g>
      )}

      {/* Solapas que se cierran al pedir */}
      {cerrando && (
        <g filter="url(#k-textura)">
          {orden.map((k, n) => (
            <motion.polygon key={k} initial={{ points: SOLAPAS.abierta[k] }} animate={{ points: SOLAPAS.cerrada[k] }}
              transition={{ ...t, delay: .35 + n * .2 }} fill={RELLENO[k]} stroke="#8a5c2e" strokeWidth=".8" />
          ))}
          <motion.polygon points="190,150 210,150 214,200 186,200" fill="#efe3c4"
            initial={{ opacity: 0 }} animate={{ opacity: .8 }} transition={{ delay: 1.3, duration: .25 }} />
          <motion.rect x="186" y="200" width="28" height="44" fill="#efe3c4" opacity=".8"
            initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 0 }} transition={{ delay: 1.45, duration: .25 }} />
        </g>
      )}

      {/* Etiqueta con la cantidad */}
      {total > 0 && !cerrando && (
        <g transform="rotate(-8 330 268)">
          <circle cx="332" cy="271" r="21" fill="#000" opacity=".25" filter="url(#k-desenfoque-chico)" />
          <circle cx="330" cy="268" r="21" fill="#fff8ea" stroke="#c8102e" strokeWidth="2" />
          <text x="330" y="271" textAnchor="middle" fill="#c8102e" fontFamily="Georgia, serif" fontWeight="700" fontSize="16">{total}</text>
          <text x="330" y="280" textAnchor="middle" fill="#3b2410" fontSize="5.5" fontWeight="700" letterSpacing=".5">{total === 1 ? 'PRODUCTO' : 'PRODUCTOS'}</text>
        </g>
      )}
    </svg>
  )
}

function Escenario({ unidades, total, cerrando, escenarioRef, desde }) {
  const [caja, animarCaja] = useAnimate()
  const ultimo = useRef(0)
  const [polvo, setPolvo] = useState([])

  // Pequeño rebote de la caja cuando cae un producto
  useEffect(() => {
    if (total > ultimo.current && caja.current)
      animarCaja(caja.current, { y: [0, 5, -1, 0], scaleY: [1, .985, 1.005, 1] }, { duration: .45, delay: .62 })
    ultimo.current = total
  }, [total, animarCaja, caja])

  return (
    <div ref={escenarioRef} className="relative aspect-square w-full">
      <motion.div ref={caja} className="absolute inset-0 origin-bottom">
        <CajaAtras cerrando={cerrando} />
        {/* Productos dentro de la caja: al cerrar se acomodan hacia abajo */}
        <motion.div className="absolute inset-0" animate={cerrando ? { y: '24%', opacity: 0 } : { y: 0, opacity: 1 }}
          transition={{ duration: cerrando ? .45 : 0, ease: 'easeIn' }}>
          <AnimatePresence>
            {unidades.slice(0, MAX_VISIBLES).map((u, n) => {
              const l = LUGARES[n % LUGARES.length]
              const capa = Math.floor(n / LUGARES.length)
              const rot = giro(u.key)
              const d = desde.current[u.key]
              const alto = ALTO * l.s
              const corrido = giro(u.key + 'x') / 5 // pequeño desorden natural
              return (
                <motion.div key={u.key} className="absolute -translate-x-1/2"
                  style={{ left: `${l.x + corrido}%`, top: `${l.y - capa * 7 - alto + Math.abs(corrido) * .4}%`, height: `${alto}%`, width: '34%', zIndex: capa * 10 + l.fila }}
                  exit={{ opacity: 0, transition: { duration: .3 } }}>
                  {/* Sombra de contacto sobre el piso de la caja (o sobre lo que hay abajo) */}
                  <motion.span aria-hidden className="absolute bottom-[-3%] left-[22%] h-[12%] w-[62%] rounded-[50%] bg-black blur-[5px]"
                    initial={{ opacity: 0 }} animate={{ opacity: .55 * l.luz }} transition={{ delay: d ? .6 : 0, duration: .25 }} />
                  <motion.img src={u.src} alt="" draggable={false}
                    initial={d ? { x: d.dx, y: d.dy, rotate: 0, scale: 1.15 } : { y: -30, opacity: 0, rotate: rot }}
                    animate={d
                      ? { x: [d.dx, d.dx * .3, 0], y: [d.dy, Math.min(d.dy, 0) - d.alto * .3, 0], rotate: [0, rot * 2, rot], scale: [1.15, .95, 1], rotateX: [0, 0, l.inclina] }
                      : { y: 0, opacity: 1, rotate: rot, rotateX: l.inclina }}
                    transition={d ? { duration: .75, times: [0, .55, 1], ease: 'easeInOut' } : { type: 'spring', stiffness: 260, damping: 20 }}
                    onAnimationComplete={() => {
                      if (desde.current[u.key]) setPolvo((v) => [...v, { id: u.key + Date.now(), x: l.x + corrido }])
                      delete desde.current[u.key]
                    }}
                    style={{
                      transformPerspective: 600, originY: 1,
                      // luz cálida desde arriba a la izquierda: el producto proyecta su sombra hacia abajo a la derecha
                      filter: `brightness(${l.luz}) contrast(1.04) saturate(1.06) drop-shadow(0 1px 1px rgba(0,0,0,.6)) drop-shadow(5px 7px 7px rgba(20,10,0,.5))`,
                    }}
                    className="relative h-full w-full object-contain object-bottom" />
                </motion.div>
              )
            })}
          </AnimatePresence>
        </motion.div>
        <CajaFrente cerrando={cerrando} total={total} />
        {/* Polvillo de cartón cuando cae un producto */}
        {polvo.map((p) => (
          <span key={p.id} className="pointer-events-none absolute" style={{ left: `${p.x}%`, top: '49%' }}>
            {[-150, -120, -95, -60, -30, -10].map((ang, i) => (
              <motion.span key={i} className="absolute h-1.5 w-1.5 rounded-full bg-[#e8c99a]"
                initial={{ x: 0, y: 0, opacity: .9, scale: 1 }}
                animate={{ x: Math.cos(ang * Math.PI / 180) * (26 + i * 4), y: Math.sin(ang * Math.PI / 180) * (20 + i * 3), opacity: 0, scale: .3 }}
                transition={{ duration: .6, ease: 'easeOut' }}
                onAnimationComplete={i === 0 ? () => setPolvo((v) => v.filter((x) => x.id !== p.id)) : undefined} />
            ))}
          </span>
        ))}
      </motion.div>

      <AnimatePresence>
        {!total && !cerrando && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-[24%] text-center font-manuscrita text-2xl text-crema/85 md:text-3xl">
            Tu caja está vacía…<br /><span className="text-celeste">¡elegí tus favoritos!</span>
          </motion.p>
        )}
        {cerrando && (
          <motion.span initial={{ scale: 2.4, opacity: 0, rotate: -25 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 1.6, type: 'spring', stiffness: 300, damping: 16 }}
            className="absolute top-[12%] left-1/2 -translate-x-1/2 rounded-xl border-4 border-[#25d366] bg-humo/70 px-5 py-2 font-pincel text-3xl text-[#25d366] backdrop-blur-sm md:text-4xl">
            ¡Caja lista!
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}

// Pantalla aparte, fuera del inicio: se abre desde el botón "Armá tu caja" del costado.
export default function ArmaTuCaja({ categorias, productos, onPedir, onPedirEmpresarial, onCerrar }) {
  const [caja, setCaja] = useState(leer)
  const [filtro, setFiltro] = useState('todos')
  const [cerrando, setCerrando] = useState(false)
  const [empresarial, setEmpresarial] = useState(false)
  const [modeloEmpresarial, setModeloEmpresarial] = useState(0)
  const [embutidoMadera, setEmbutidoMadera] = useState(embutidosCajaMadera[0].slug)
  const modeloCaja = empresarial ? opcionesCajaEmpresarial[modeloEmpresarial].nombre : undefined
  const escenario = useRef(null)
  const carruselCategorias = useRef(null)
  const desde = useRef({})

  const moverCategorias = (direccion) => {
    const carrusel = carruselCategorias.current
    const [primera, segunda] = carrusel.children
    if (segunda) carrusel.scrollBy({ left: direccion * (segunda.offsetLeft - primera.offsetLeft) })
  }

  // El bloqueo del scroll de fondo lo maneja App (hayOverlay)
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onCerrar()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onCerrar])

  useEffect(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify(caja)) } catch { /* sin storage */ }
  }, [caja])

  const porSlug = useMemo(() => Object.fromEntries(productos.map((p) => [p.slug, p])), [productos])
  const surtidoStandard = opcionesCajaEmpresarial[0].surtido
  const lista = caja.filter((c) => porSlug[c.slug])
  const total = lista.reduce((a, c) => a + c.n, 0)
  const importe = subtotalCaja(lista.map((c) => ({ slug: c.slug, deCaja: true, cantidad: c.n })))
  const unidades = lista.flatMap((c) => Array.from({ length: c.n }, (_, k) => ({ key: `${c.slug}#${k}`, src: foto(porSlug[c.slug]) })))
  const visibles = filtro === 'todos' ? productos : productos.filter((p) => p.categoria === filtro)
  const cuantos = (slug) => lista.find((c) => c.slug === slug)?.n || 0

  const sumar = (p, origen) => {
    if (cerrando) return
    const n = cuantos(p.slug)
    const lugar = total < MAX_VISIBLES ? LUGARES[total % LUGARES.length] : null
    const e = escenario.current?.getBoundingClientRect()
    if (origen && e && lugar && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const capa = Math.floor(total / LUGARES.length)
      const alto = e.height * ALTO / 100 * lugar.s
      const fx = e.left + e.width * lugar.x / 100
      const fy = e.top + e.height * (lugar.y - capa * 7) / 100 - alto / 2
      desde.current[`${p.slug}#${n}`] = { dx: origen.left + origen.width / 2 - fx, dy: origen.top + origen.height / 2 - fy, alto: e.height }
    }
    setCaja((v) => (n ? v.map((c) => (c.slug === p.slug ? { ...c, n: c.n + 1 } : c)) : [...v, { slug: p.slug, n: 1 }]))
  }
  const sacar = (p) => setCaja((v) => v.flatMap((c) => (c.slug !== p.slug ? [c] : c.n > 1 ? [{ ...c, n: c.n - 1 }] : [])))

  const pedir = () => {
    if (!total || cerrando) return
    setCerrando(true)
    setTimeout(() => {
      onPedir(lista.map((c) => ({ producto: porSlug[c.slug], presentacion: presentacionesCaja.get(c.slug), cantidad: c.n })))
      setCaja([])
      setCerrando(false)
    }, 2700)
  }

  return (
    <motion.div id="arma-tu-caja" role="dialog" aria-modal aria-label="Armá tu caja de productos" data-lenis-prevent
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .4 }}
      className={`fixed inset-0 z-[45] overflow-y-auto overscroll-contain bg-humo partido:grid partido:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] partido:overflow-hidden ${empresarial ? 'lg:partido:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]' : ''}`}>

      {/* Mesa: la caja es la protagonista. Arriba y fija en celular; mitad izquierda a pantalla completa en compu. */}
      <Mesa total={total} importe={importe} empresarial={empresarial} cerrando={cerrando} onCerrar={onCerrar} onPedir={pedir} onVaciar={() => setCaja([])}>
        {empresarial ? (
          <figure className="flex w-full min-w-0 flex-col items-center justify-center gap-2 px-4 text-center max-md:portrait:overflow-x-clip max-md:portrait:px-0 lg:px-0">
            {modeloEmpresarial === 0 ? (
              <div className="relative aspect-video w-full max-md:portrait:w-[min(112%,calc((100cqh_-_3rem)*16/9))]">
                <img src="/img/marca/caja-empresarial-standard.webp" alt="Caja empresarial Standard negra abierta, con ilustraciones y el logo rojo de Nuevo Munich"
                  width="1280" height="720" decoding="async" className="block h-full w-full" />
                <motion.div aria-hidden className="pointer-events-none absolute inset-x-[12%] top-[45%] bottom-[21%] grid grid-cols-[0.8fr_1.1fr_1.15fr_1.15fr_0.8fr] items-end"
                  animate={cerrando ? { opacity: 0, y: 8 } : { opacity: 1, y: 0 }}>
                  <AnimatePresence>
                    {surtidoStandard.filter(({ slug }) => porSlug[slug]).map(({ slug }) => (
                      <motion.img key={slug} src={foto(porSlug[slug])} alt="" draggable={false}
                        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="h-full min-h-0 w-full origin-bottom scale-135 object-contain object-bottom drop-shadow-md first:scale-125 last:scale-125" />
                    ))}
                  </AnimatePresence>
                </motion.div>
              </div>
            ) : (
              <div className="relative aspect-[3/2] w-full max-md:portrait:w-[min(112%,calc((100cqh_-_3rem)*1.5))]">
                <img src={modeloEmpresarial === 1 ? '/img/marca/caja-empresarial-madera.webp' : '/img/marca/caja-empresarial-premium.webp'}
                  alt={modeloEmpresarial === 1 ? 'Caja de madera con tapa de vidrio y tres compartimentos' : 'Caja Premium de madera con tapa de vidrio y siete compartimentos'}
                  width="1200" height="800" decoding="async" className="block h-full w-full rounded-lg" />
                {modeloEmpresarial === 1 ? (
                  <div className="absolute inset-x-[17%] top-[34%] bottom-[24%] grid grid-cols-3 items-end gap-[3%]">
                    <img src="/img/marca/vino-sin-etiqueta.webp" alt="Botella de vino sin etiqueta"
                      width="200" height="768" className="h-full min-h-0 w-full object-contain object-bottom drop-shadow-md" />
                    {[salameCajaMadera.slug, embutidoMadera].map((slug) => porSlug[slug] && (
                      <img key={slug} src={foto(porSlug[slug])} alt=""
                        className="h-full min-h-0 w-full origin-bottom scale-125 object-contain object-bottom drop-shadow-md" />
                    ))}
                  </div>
                ) : (
                  opcionesCajaEmpresarial[2].surtido.map(({ slug }, indice) => porSlug[slug] && (
                    <img key={slug} src={foto(porSlug[slug])} alt="" style={compartimentosPremium[indice]}
                      className="absolute object-contain drop-shadow-md" />
                  ))
                )}
              </div>
            )}
            <figcaption className="w-full px-2 text-balance font-display text-[clamp(1rem,4cqw,1.875rem)] leading-tight text-crema">{modeloCaja}</figcaption>
          </figure>
        ) : (
          <Escenario unidades={unidades} total={total} cerrando={cerrando} escenarioRef={escenario} desde={desde} />
        )}
      </Mesa>

      {/* Productos para elegir */}
      <div data-lenis-prevent className={`@container relative min-w-0 bg-[radial-gradient(ellipse_100%_16rem_at_top,#1d3429,transparent)] px-4 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 partido:h-svh partido:overflow-y-auto partido:overscroll-contain lg:pt-10 partido:pb-12 bajo:pt-3 ${empresarial ? 'lg:px-6' : 'lg:px-10'}`}>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .45 }}
          className="relative isolate grid grid-cols-[minmax(0,1fr)_clamp(3.5rem,21cqi,7rem)] items-start gap-2.5 py-1 @min-[40rem]:grid-cols-[minmax(0,1fr)_clamp(7rem,20cqi,11rem)] @min-[40rem]:items-center @min-[40rem]:gap-4">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_28%_55%,#c8102e25,transparent_68%)]" />
          <div className="min-w-0">
            <h2 className={`font-display text-[clamp(2rem,10cqi,4rem)] leading-[.95] font-bold text-crema @min-[40rem]:text-[clamp(2.85rem,12cqi,7.25rem)] bajo:text-[clamp(2rem,10.5cqi,4rem)] ${empresarial ? 'lg:partido:text-[clamp(2.5rem,6cqi,3.5rem)]' : ''}`}>Armá tu caja</h2>
            <div className="mt-3 flex items-center gap-3 bajo:mt-2">
              <span aria-hidden className="h-px w-5 shrink-0 bg-[#f7d991]/65 sm:w-9" />
              <p className={`font-pincel text-[clamp(1.875rem,7cqi,4.125rem)] leading-tight text-[#f7d991] [text-shadow:0_1px_14px_#f7d99135] bajo:text-[1.625rem] ${empresarial ? 'lg:partido:text-[clamp(1.65rem,4cqi,2.25rem)]' : ''}`}>Para estas fiestas</p>
              <span aria-hidden className="hidden h-px w-12 bg-gradient-to-r from-[#f7d991]/70 to-transparent sm:block sm:w-24" />
            </div>
            <p className="mt-3 max-w-md text-base leading-snug text-crema/90 md:text-lg bajo:hidden">
              Elegí tus favoritos de Nuevo Munich para regalar o compartir en la mesa navideña.
            </p>
          </div>
          <img src="/img/pino-caja.webp" alt="" width="440" height="442" decoding="async"
            className="pointer-events-none block h-auto w-full drop-shadow-[0_12px_16px_#0008]" />
        </motion.div>

        <div role="group" aria-label="Tipo de caja" className="mx-auto mt-4 grid w-full max-w-md grid-cols-2 gap-2 sm:gap-3">
          {['Caja clásica', 'Caja empresarial'].map((nombre, indice) => {
            const esEmpresarial = indice === 1
            return (
              <button key={nombre} type="button" disabled={cerrando} aria-pressed={empresarial === esEmpresarial}
                onClick={() => setEmpresarial(esEmpresarial)}
                className={`flex min-h-11 min-w-0 items-center justify-center rounded-full border px-2 py-2 text-center text-sm leading-tight font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-oro disabled:opacity-50 sm:px-4 ${empresarial === esEmpresarial ? 'border-oro bg-oro text-humo' : 'border-crema/30 text-crema hover:border-oro'}`}>
                {nombre}
              </button>
            )
          })}
        </div>
        {empresarial ? <CajaRegalo seleccion={modeloEmpresarial} onSeleccion={setModeloEmpresarial}
          embutido={embutidoMadera} onEmbutido={setEmbutidoMadera} onPedir={onPedirEmpresarial} /> : (
          <>

        {/* Filtros fijos arriba mientras se recorre la lista */}
        <div className="sticky top-[max(46svh,300px)] z-10 -mx-4 mt-4 bg-humo/90 px-4 py-1.5 backdrop-blur-md sm:-mx-6 sm:px-6 partido:top-0 lg:-mx-10 lg:px-10 bajo:mt-2">
          <div role="group" aria-label="Filtrar productos por categoría" className="flex items-center gap-1.5">
            <button type="button" aria-label="Categorías anteriores" onClick={() => moverCategorias(-1)}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-crema/25 bg-carbon text-crema hover:border-oro hover:text-oro focus-visible:outline-2 focus-visible:outline-oro">
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <div ref={carruselCategorias} className="no-scrollbar relative flex min-w-0 flex-1 snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain p-1.5 scroll-px-1.5 motion-safe:scroll-smooth">
              {categorias.map((c) => {
                const seleccionada = filtro === c.slug
                const imagen = c.imagen_url
                const fondo = c.slug === 'linea-ogianco' ? 'bg-roble' : 'bg-white'
                return (
                  <button key={c.slug} type="button" aria-label={c.nombre} aria-pressed={seleccionada}
                    onClick={() => setFiltro(seleccionada ? 'todos' : c.slug)}
                    className={`flex aspect-[3/2] min-w-0 shrink-0 basis-[calc((100%-0.5rem)/2)] snap-start items-center justify-center overflow-hidden rounded-xl border text-center text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crema @min-[27rem]:basis-[calc((100%-1rem)/3)] @min-[40rem]:basis-[calc((100%-1.5rem)/4)] ${imagen ? fondo : 'bg-carbon px-2 text-crema'} ${seleccionada ? 'border-celeste ring-2 ring-celeste' : 'border-white/20 hover:border-crema/60'}`}>
                    {imagen ? <img src={imagen} alt="" decoding="async" className={`h-full w-full object-contain ${c.slug === 'linea-ogianco' ? 'p-1' : ''}`} /> : c.nombre}
                  </button>
                )
              })}
            </div>
            <button type="button" aria-label="Categorías siguientes" onClick={() => moverCategorias(1)}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-crema/25 bg-carbon text-crema hover:border-oro hover:text-oro focus-visible:outline-2 focus-visible:outline-oro">
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <motion.ul layout className="mt-2 grid grid-cols-2 gap-3 @md:grid-cols-3 @3xl:grid-cols-4 partido:gap-4">
          <AnimatePresence mode="popLayout">
            {visibles.map((p, i) => {
              const n = cuantos(p.slug)
              return (
                <motion.li key={p.slug} layout initial={{ opacity: 0, scale: .94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .94 }}
                  transition={{ duration: .3, delay: Math.min(i, 8) * .02 }}
                  className={`group relative flex flex-col rounded-2xl border bg-carbon p-2.5 transition-colors ${n ? 'border-celeste/70 shadow-[0_0_0_1px_rgba(63,196,230,.25),0_10px_30px_-10px_rgba(63,196,230,.35)]' : 'border-white/[.07] hover:border-white/20'}`}>
                  {/* Foto original (fondo blanco), como en el catálogo; el recorte va solo dentro de la caja */}
                  {/* Tocar la foto también suma; el botón + flota en la esquina y se abre en [− n +] al tener unidades */}
                  <div onClick={(e) => sumar(p, e.currentTarget.querySelector('[data-foto]')?.getBoundingClientRect())}
                    className="relative aspect-square cursor-pointer overflow-hidden rounded-xl bg-white">
                    <img src={miniatura(fotosDe(p)[0])} alt="" loading="lazy" decoding="async" data-foto onError={respaldoFoto}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    <span aria-hidden className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent transition-opacity duration-300 ${n ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} />

                    <motion.div layout onClick={(e) => e.stopPropagation()} transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                      className={`absolute right-2 bottom-2 flex items-center rounded-full shadow-[0_8px_20px_-6px_rgba(0,0,0,.55)] ring-2 ring-white/70 ${n ? 'bg-celeste p-1' : 'bg-transparent'}`}>
                      <AnimatePresence mode="popLayout" initial={false}>
                        {n > 0 && (
                          <motion.button key="menos" layout initial={{ opacity: 0, scale: .5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .5 }}
                            onClick={() => sacar(p)} aria-label={`Sacar ${p.nombre} de la caja`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-humo transition hover:bg-black/10 active:scale-90">
                            <Minus size={16} strokeWidth={3} />
                          </motion.button>
                        )}
                        {n > 0 && (
                          <motion.span key={`n${n}`} layout initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }}
                            aria-live="polite" className="min-w-5 text-center text-sm font-bold text-humo tabular-nums">{n}</motion.span>
                        )}
                      </AnimatePresence>
                      <motion.button layout whileTap={{ scale: .85 }}
                        onClick={(e) => sumar(p, e.currentTarget.closest('li').querySelector('[data-foto]')?.getBoundingClientRect())}
                        aria-label={`Sumar ${p.nombre} a la caja`}
                        className={`relative flex items-center justify-center rounded-full transition-colors ${n ? 'h-8 w-8 bg-humo text-celeste' : 'h-11 w-11 bg-celeste text-humo hover:bg-white'}`}>
                        <Plus size={n ? 16 : 22} strokeWidth={3} className="relative transition-transform duration-300 group-hover:rotate-90" />
                      </motion.button>
                    </motion.div>
                  </div>
                  <p className="mt-2.5 line-clamp-2 min-h-[2.5em] text-[13px] leading-tight font-bold text-crema">{p.nombre}</p>
                  <p className="mt-0.5 text-[11px] text-crema/50">{mostrarPresentacion(presentacionesCaja.get(p.slug))}</p>
                  <p className="mt-1 text-sm font-bold text-oro">{precioCaja(p.slug) === null ? 'Precio a consultar' : pesos(precioCaja(p.slug))}</p>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </motion.ul>

        <Beneficios className="mt-10 grid-cols-2 gap-y-5 sm:grid-cols-4" items={[
          { icono: BadgeCheck, texto: 'Calidad premium' },
          { icono: Award, texto: 'Productos seleccionados' },
          { icono: Star, texto: 'Variedad de fiambres' },
          { icono: ThumbsUp, texto: 'Sabor incomparable' },
        ]} />
          </>
        )}
      </div>
    </motion.div>
  )
}

// Motas de polvo flotando en la luz (posiciones fijas para que no cambien entre renders)
const MOTAS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100, top: 8 + ((i * 53) % 70), t: 1 + (i % 3), d: 7 + (i % 5) * 1.7, del: -(i * .9),
}))
const LUCES_CAJA = ['#ffcf72', '#f08583', '#a2dfb7', '#ffcf72', '#ffcf72', '#f08583', '#a2dfb7', '#ffcf72', '#ffcf72']

// La mesa de madera con la caja: luz cálida que sigue al puntero y polvo en el aire.
function Mesa({ children, total, importe, empresarial, cerrando, onCerrar, onPedir, onVaciar }) {
  const [estadoEnlace, setEstadoEnlace] = useState('')
  const enlaceCaja = new URL(`${location.pathname}#caja`, location.origin).href
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 120, damping: 18 })
  const sy = useSpring(my, { stiffness: 120, damping: 18 })
  const luzX = useTransform(sx, [-.5, .5], ['25%', '75%'])
  const luzY = useTransform(sy, [-.5, .5], ['15%', '55%'])
  const luz = useMotionTemplate`radial-gradient(ellipse 55% 45% at ${luzX} ${luzY}, rgba(255,196,120,.26), rgba(255,150,60,.08) 45%, transparent 75%)`

  const mover = (e) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - .5)
    my.set((e.clientY - r.top) / r.height - .5)
  }

  const compartir = async () => {
    try {
      await navigator.clipboard.writeText(enlaceCaja)
      setEstadoEnlace('copiado')
    } catch {
      setEstadoEnlace('manual')
    }
  }

  return (
    <div className="sticky top-0 z-20 partido:relative partido:h-svh">
      <div onPointerMove={mover} onPointerLeave={() => { mx.set(0); my.set(0) }}
        className={`relative flex h-[46svh] min-h-[300px] flex-col bg-cover bg-center shadow-[0_20px_40px_-10px_rgba(0,0,0,.8)] partido:h-full ${empresarial ? 'max-md:portrait:h-[min(52svh,30rem)] max-md:portrait:min-h-[330px]' : ''}`}
        style={{ backgroundImage: `url(${marca.madera})` }}>
        {/* Viñeta, luz cálida que sigue al mouse y polvo en el aire */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_70%_at_50%_45%,transparent_30%,rgba(0,0,0,.7))]" />
          <motion.div className="absolute inset-0 mix-blend-screen" style={{ background: luz }} />
          <div className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-black/50 to-transparent" />
          <div className="absolute inset-x-8 top-[-1.4rem] flex h-9 items-end justify-between rounded-[50%] border-b border-[#e4c382]/25 px-1 md:inset-x-14">
            {LUCES_CAJA.map((color, i) => (
              <span key={i} className="caja-luz size-1 rounded-full bg-[#fff4d0] shadow-[0_0_6px_2px_currentColor,0_0_15px_3px_currentColor] sm:size-1.5"
                style={{ color, marginBottom: Math.abs(i - 4) ** 2 * .45, animationDelay: `${i * -.37}s` }} />
            ))}
          </div>
          <div className="absolute top-0 left-1/2 w-[clamp(4.75rem,19%,9rem)] -translate-x-1/2 bajo:w-20 max-[359px]:left-[46%] max-[359px]:w-16">
            <div className="caja-esferas relative">
              <img src="/img/adornos-caja.webp" alt="" width="440" height="309" decoding="async"
                className="block h-auto w-full drop-shadow-[0_8px_12px_#0009]" />
              <span className="caja-reflejo absolute top-[53%] left-[61%]" />
              <span className="caja-reflejo absolute top-[57%] left-[88%] [animation-delay:2.25s]" />
            </div>
          </div>
          {MOTAS.map((m, i) => (
            <span key={i} className="mota" style={{ left: `${m.left}%`, top: `${m.top}%`, width: m.t, height: m.t, '--d': `${m.d}s`, '--del': `${m.del}s` }} />
          ))}
        </div>

        {/* Barra superior sobre la mesa */}
        <div className={`relative z-10 flex items-center justify-between gap-3 px-4 pt-3 sm:px-6 lg:px-8 lg:pt-6 ${empresarial ? 'lg:partido:[@media(max-height:780px)]:pt-2' : ''}`}>
          <button onClick={onCerrar}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-black/35 px-4 text-sm text-crema backdrop-blur-md transition hover:border-crema/40">
            <ArrowLeft size={17} /> <span>Volver<span className="hidden sm:inline"> al catálogo</span></span>
          </button>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button type="button" onClick={compartir} aria-label="Compartir Armá tu caja"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 text-sm text-crema backdrop-blur-md transition hover:border-crema/40 focus-visible:outline-2 focus-visible:outline-oro sm:px-4">
              <Link2 size={17} aria-hidden /> <span className="max-[359px]:hidden">Compartir</span>
            </button>
            <div className="relative isolate my-1 mr-1 shrink-0">
              <span aria-hidden className="caja-logo-estela pointer-events-none absolute inset-0 -z-10">
                <img src={marca.logo} alt="" className="caja-logo-luz h-full w-full object-contain" />
              </span>
              <img src={marca.logo} alt="Nuevo Munich" className={`caja-logo h-9 w-auto sm:h-14 partido:h-16 ${empresarial ? 'lg:partido:[@media(max-height:780px)]:h-11' : ''}`} />
            </div>
          </div>
          <div role="status" className={estadoEnlace === 'copiado' ? 'absolute top-full right-4 mt-1 rounded-lg bg-humo px-3 py-2 text-sm font-bold text-crema' : 'sr-only'}>
            {estadoEnlace === 'copiado' ? 'Enlace copiado' : estadoEnlace === 'manual' ? 'Copiá el enlace de la caja manualmente.' : ''}
          </div>
          {estadoEnlace === 'manual' && (
            <input aria-label="Enlace para compartir Armá tu caja" readOnly value={enlaceCaja}
              onFocus={(e) => e.target.select()}
              className="absolute top-full right-4 mt-1 w-[min(20rem,calc(100%-2rem))] rounded-lg border border-oro bg-humo px-3 py-2 text-sm text-crema" />
          )}
        </div>

        {/* La caja, lo más grande posible según el lugar disponible */}
        <div className={`relative flex min-h-0 flex-1 items-center justify-center px-2 lg:px-8 lg:landscape:px-0 partido:pb-[4.5rem] lg:pb-24 ${empresarial ? 'lg:partido:px-4 lg:partido:pb-0' : ''}`} style={{ containerType: 'size' }}>
          <div className={`w-[min(100cqw,108cqh)] partido:w-[min(100cqw,100cqh)] partido:translate-y-0 ${empresarial || !total ? '-translate-y-7' : ''} ${empresarial ? 'max-md:portrait:w-[min(100cqw,155cqh)] max-md:portrait:translate-y-0 lg:landscape:w-[min(100cqw,114cqh)] lg:partido:w-[min(100cqw,55rem,calc((100cqh_-_3rem)*1.5))]' : 'lg:landscape:w-[min(100cqw,124cqh)]'}`}>
            {children}
          </div>
        </div>

        {/* En celular, el botón ocupa espacio dentro de la mesa. */}
        {!empresarial && <div className={`${total ? 'flex' : 'hidden partido:flex'} relative z-10 mx-auto mb-2 w-[min(20rem,calc(100%-2rem))] shrink-0 items-center gap-2 rounded-full border border-white/10 bg-black/60 p-1 shadow-[0_10px_30px_rgba(0,0,0,.6)] backdrop-blur-md partido:absolute partido:bottom-3 partido:left-1/2 partido:mb-0 partido:w-[min(22rem,calc(100%-2rem))] partido:-translate-x-1/2 lg:bottom-6 partido:bg-black/45 partido:p-2`}>
          <motion.button onClick={onPedir} disabled={!total || cerrando} whileTap={{ scale: .97 }}
            className="relative inline-flex min-h-12 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full bg-munich px-5 text-sm font-bold tracking-wide text-crema uppercase shadow-lg transition-colors hover:bg-munich-deep disabled:opacity-40">
            {total > 0 && !cerrando && <span aria-hidden className="brillo-boton absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" />}
            <PackageCheck size={18} />
            <span className="flex flex-col items-start py-1 leading-tight">
              <span>{cerrando ? 'Cerrando tu caja…' : 'Continuar con mi caja'}</span>
              <span aria-live="polite" className="text-xs normal-case tracking-normal">
                {total} {total === 1 ? 'unidad' : 'unidades'} · {importe === null ? 'Total a consultar' : `Total ${pesos(importe)}`}
              </span>
            </span>
          </motion.button>
          <button onClick={onVaciar} disabled={!total || cerrando} aria-label="Vaciar la caja"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 text-crema/80 transition hover:border-munich hover:text-crema disabled:opacity-30"><Trash2 size={18} /></button>
        </div>}
      </div>
    </div>
  )
}
