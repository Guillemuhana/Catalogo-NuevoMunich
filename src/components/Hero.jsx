import { motion } from 'motion/react'
import { ArrowRight, ChevronDown, MapPin } from 'lucide-react'
import { ZONAS_ENTREGA } from '../data/zonas'
import { compartimentosPremium, opcionesCajaEmpresarial } from '../data/cajas'
import { marca } from '../data/seed'
import Humo from './Humo'
import LuzCine from './LuzCine'

const ease = [.22, 1, .36, 1]
const zonas = new Intl.ListFormat('es-AR').format(ZONAS_ENTREGA.map(({ zona }) => zona))
const cajas = [
  { id: 'clasica', foto: 'popup-arma-tu-caja.webp' },
  ...opcionesCajaEmpresarial.filter(({ surtido }) => surtido).map(({ id, surtido }) => ({ id, foto: `caja-empresarial-${id}.webp`, surtido })),
]

function FotoCaja({ id, foto, surtido }) {
  const premium = id === 'premium'
  return (
    <span className="flex h-[clamp(3.25rem,16vw,5rem)] min-w-0 items-center justify-center overflow-hidden rounded-lg bg-[#4d2f1d] max-lg:bajo:h-11 lg:h-22">
      <span className={`relative block min-w-0 w-full ${premium ? 'aspect-[3/2] max-w-[7.5rem] max-lg:bajo:max-w-[4.125rem] lg:max-w-[8.25rem]' : 'aspect-video max-w-[8.89rem] max-lg:bajo:max-w-[4.89rem] lg:max-w-[9.77rem]'}`}>
        <img src={`/img/marca/${foto}`} alt="" loading="lazy" decoding="async"
          className="absolute inset-0 h-full w-full rounded-lg object-contain" />
        {id === 'standard' && (
          <span className="absolute inset-x-[12%] top-[45%] bottom-[21%] grid grid-cols-5 items-end">
            {surtido.map(({ slug }) => (
              <img key={slug} src={`/img/caja/${slug}.webp`} alt="" loading="lazy" decoding="async"
                className="h-full min-h-0 w-full origin-bottom scale-125 object-contain object-bottom drop-shadow-sm" />
            ))}
          </span>
        )}
        {premium && surtido.map(({ slug }, index) => (
          <img key={slug} src={`/img/caja/${slug}.webp`} alt="" loading="lazy" decoding="async"
            style={compartimentosPremium[index]} className="absolute object-contain drop-shadow-sm" />
        ))}
      </span>
    </span>
  )
}

function Palabra({ children, delay }) {
  return (
    <span className="inline-block overflow-hidden pb-[.08em] align-bottom">
      <motion.span className="inline-block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 1.1, ease, delay }}>
        {children}
      </motion.span>
    </span>
  )
}

// La comida de la foto está a la izquierda y la derecha queda libre.
// Pantalla ancha: el texto va en esa zona libre. Celular y tablet: la foto arriba y el texto abajo.
// En ningún caso hay letras encima de la comida.
export default function Hero({ onCaja }) {
  return (
    <section id="top" className="relative flex flex-col bg-humo max-lg:h-[100svh] sm:min-h-[100svh] ancho:block ancho:h-[100svh] lg:ancho:min-h-[420px]">
      <div className="relative aspect-[1280/1216] min-h-0 w-full overflow-hidden sm:aspect-video lg:mt-20 lg:shrink-0 ancho:absolute ancho:inset-0 ancho:mt-0 ancho:aspect-auto ancho:h-full">
        <picture>
          <source media="(min-width: 640px)" srcSet={marca.hero} />
          <motion.img
          src="/img/marca/hero-movil-extendida.webp" alt="Trío de panchos y salchicha con piel tipo Frankfurt Nuevo Munich" fetchPriority="high"
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.6, ease }}
          className="h-full w-full origin-top-left object-cover object-left-top"
        />
        </picture>
        <Humo />
        <LuzCine />
        <div className="absolute inset-x-0 top-0 hidden h-8 bg-gradient-to-b from-humo to-transparent lg:block ancho:h-28 ancho:from-humo/70" />
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-humo to-transparent ancho:h-20" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-start px-5 pt-2 pb-4 sm:justify-center sm:px-8 ancho:justify-center hero-texto ancho:absolute ancho:inset-y-0 ancho:px-0 ancho:pt-24 ancho:pr-[3vw] ancho:pb-6 max-lg:bajo:pt-20 max-lg:bajo:pb-2">
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .5, duration: .8 }}
          className="mb-3 flex items-center gap-3 text-[11px] tracking-[.35em] text-oro uppercase sm:mb-5 max-lg:bajo:mb-2">
          <span className="h-px w-8 shrink-0 bg-oro" /> Córdoba · Desde 1972
        </motion.p>

        <h1 className="hero-titulo font-display text-[min(17vw,7.5rem)] leading-[.92] text-crema">
          <Palabra delay={.35}>Artesanos</Palabra><br />
          <Palabra delay={.5}><span className="text-crema/75">del</span></Palabra>{' '}
          <Palabra delay={.62}><span className="texto-oro pr-[.08em] italic">Sabor</span></Palabra>
        </h1>

        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 1 }}
          className="mt-6 hidden max-w-xl text-lg leading-relaxed font-light text-crema/80 lg:block ancho:text-[clamp(.95rem,1.2vw,1.2rem)] [@media(max-height:520px)]:hidden">
          Recetas centroeuropeas heredadas de generación en generación. Fiambres, salchichas y especialidades hechas como en Austria.
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .45, duration: .55, ease }}
          className="@container/cajas mt-3 flex flex-col items-start lg:mt-8">
          <button type="button" onClick={onCaja}
            className="borde-pedido group relative inline-flex w-full flex-col items-stretch justify-center gap-3 overflow-hidden rounded-2xl bg-linear-to-br from-[#c8102e] to-[#7b091e] p-3 text-left text-white shadow-[0_0_20px_#ffbf0038,0_14px_35px_-10px_#d51438a0] ring-1 ring-inset ring-oro transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oro active:scale-[.98] sm:max-w-[34rem] max-lg:bajo:gap-2 max-lg:bajo:py-2 lg:@min-[27rem]/cajas:flex-row lg:@min-[27rem]/cajas:items-center">
            <span className="flex min-w-0 items-center justify-between gap-2 px-1 lg:shrink-0 lg:gap-3 lg:px-2">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs leading-tight font-bold tracking-widest text-[#ffdfaa] uppercase">Armá tu caja</span>
                <span className="text-[clamp(1.25rem,5vw,1.65rem)] leading-tight font-bold">Realizá tu pedido</span>
              </span>
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-[#ffdc8a] text-[#45101a] transition-transform motion-safe:group-hover:translate-x-0.5">
                <ArrowRight size={20} strokeWidth={2.5} />
              </span>
            </span>
            <span aria-hidden="true" className="relative grid min-w-0 grid-cols-3 gap-1 rounded-xl bg-[#350e13] p-1 shadow-inner ring-1 ring-white/15 lg:@min-[27rem]/cajas:flex-1">
              {cajas.map((caja) => <FotoCaja key={caja.id} {...caja} />)}
            </span>
          </button>
          <details className="group/zonas mt-3 max-w-full max-lg:bajo:mt-1">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full bg-oro px-3.5 font-bold text-humo shadow-[0_4px_16px_#ffc40032] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oro [&::-webkit-details-marker]:hidden">
              <MapPin size={18} aria-hidden="true" className="shrink-0" />
              <span className="text-base leading-tight uppercase">¡Envío gratis!</span>
              <span className="text-xs leading-tight">Ver zonas</span>
              <ChevronDown size={15} aria-hidden="true" className="shrink-0 group-open/zonas:rotate-180" />
            </summary>
            <p className="mt-2 pb-1 text-sm text-crema/85">Envío gratis a {zonas}.</p>
          </details>
        </motion.div>
      </div>

      {/* Brasas que suben por la zona libre de la foto */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[5] hidden overflow-hidden ancho:block">
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="brasa" style={{ left: `${62 + (i * 37) % 36}%`, animationDelay: `${(i * 1.3) % 9}s`, animationDuration: `${7 + (i * 3) % 7}s` }} />
        ))}
      </div>

      {/* Sello giratorio: solo en pantallas anchas y altas, en la esquina libre de la foto */}
      <motion.div initial={{ opacity: 0, scale: .6, rotate: -40 }} animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ delay: 1.3, duration: 1.2, ease }}
        className="absolute right-[3vw] bottom-8 z-10 hidden h-28 w-28 ancho:block xl:h-32 xl:w-32 [@media(max-height:780px)]:!hidden">
        <svg viewBox="0 0 200 200" className="h-full w-full animate-spin-slow">
          <defs><path id="c" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" /></defs>
          <text className="fill-crema/85 font-display" fontSize="16">
            <textPath href="#c" textLength="486" lengthAdjust="spacing">Fiambres artesanales · Recetas austríacas · </textPath>
          </text>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-display text-3xl text-oro xl:text-4xl">1972</span>
        </div>
      </motion.div>
    </section>
  )
}
