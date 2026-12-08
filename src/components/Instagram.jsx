import { Gift, Package } from 'lucide-react'
import { motion } from 'motion/react'
import { marca, productos } from '../data/seed'
import { irA } from '../lib/scroll'

export const IconoInstagram = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
)

// Son fotos de la marca que llevan al perfil. No es el feed en vivo: eso requiere conectar la cuenta.
const ambiente = productos.filter((p) => p.destacado).map((p) => p.imagenes[p.imagenes.length - 1])
const fila1 = [marca.oktoberfest[4], ambiente[4], marca.foodtruck[1], ambiente[1], marca.oktoberfest[3], ambiente[5]]
const fila2 = [ambiente[0], marca.oktoberfest[2], ambiente[2], marca.foodtruck[0], ambiente[6], marca.oktoberfest[0]]

function Fila({ fotos, reves }) {
  return (
    <div className={`flex w-max gap-3 hover:[animation-play-state:paused] md:gap-4 ${reves ? 'animate-marquee-inverso' : 'animate-marquee-lento'}`}>
      {[...fotos, ...fotos].map((f, i) => (
        <a key={`${f}${i}`} href={marca.instagram} target="_blank" rel="noreferrer" aria-hidden={i >= fotos.length} tabIndex={i >= fotos.length ? -1 : undefined}
          aria-label={`Ver ${marca.instagramUsuario} en Instagram`}
          className="group relative block h-40 w-40 shrink-0 overflow-hidden rounded-2xl md:h-60 md:w-60">
          <img src={f} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
          <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-tr from-[#f9ce34]/85 via-[#ee2a7b]/85 to-[#6228d7]/85 text-white opacity-0 transition duration-300 group-hover:opacity-100"><IconoInstagram size={34} /></span>
        </a>
      ))}
    </div>
  )
}

export default function Instagram() {
  return (
    <section id="instagram" className="relative mt-20 overflow-hidden md:mt-32">
      <div className="mx-auto mb-8 flex max-w-7xl flex-col gap-5 px-5 md:mb-12 md:flex-row md:items-end md:justify-between md:px-8">
        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .8 }}>
          <p className="mb-2 flex items-center gap-3 text-[11px] tracking-[.4em] text-oro uppercase"><span className="h-px w-8 bg-oro" />Seguinos en Instagram</p>
          <a href={marca.instagram} target="_blank" rel="noreferrer" className="texto-instagram font-display text-[13vw] leading-[1.05] sm:text-7xl lg:text-8xl">{marca.instagramUsuario}</a>
        </motion.div>
        <a href={marca.instagram} target="_blank" rel="noreferrer"
          className="inline-flex h-14 w-fit shrink-0 items-center gap-3 rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] px-7 text-xs font-bold tracking-[.18em] text-white uppercase shadow-lg shadow-[#ee2a7b]/30 transition hover:scale-105">
          <IconoInstagram size={19} /> Seguir
        </a>
      </div>
      <div className="space-y-3 md:space-y-4">
        <Fila fotos={fila1} />
        <Fila fotos={fila2} reves />
      </div>
    </section>
  )
}

// Pestañas fijas del borde derecho del catálogo.
export function PestanaInstagram({ onCaja }) {
  return (
    <div className="fixed top-1/2 right-0 z-40 flex max-h-[calc(100dvh-1rem)] -translate-y-1/2 flex-col items-end gap-2 [@media(max-height:520px)]:overflow-y-auto">
      <a href={marca.instagram} target="_blank" rel="noreferrer" aria-label="Seguinos en Instagram"
        className="flex flex-col items-center gap-2 rounded-l-xl bg-gradient-to-b from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] px-1.5 py-3 text-white shadow-lg shadow-black/40 transition-[padding] hover:pr-2.5">
        <IconoInstagram size={15} />
        <span className="text-[10px] font-bold tracking-[.2em] uppercase [writing-mode:vertical-rl] rotate-180">Instagram</span>
      </a>
      {onCaja && (
        <button onClick={onCaja} aria-label="Armá tu caja de productos"
          className="pulso-caja group relative flex flex-col items-center gap-2.5 overflow-hidden rounded-l-2xl bg-gradient-to-b from-[#e8bb7a] via-[#d9a867] to-[#a8743f] px-2 py-4 text-humo shadow-lg shadow-black/40 ring-1 ring-white/20 transition-[padding] duration-300 hover:pr-3.5 md:px-2.5 md:py-5">
          <span aria-hidden className="brillo-caja pointer-events-none absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-white/40 to-transparent" />
          <Package size={20} strokeWidth={2.4} className="relative transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
          <span className="relative text-[12px] font-bold tracking-[.2em] uppercase [writing-mode:vertical-rl] rotate-180 md:text-[13px]">Armá tu caja</span>
        </button>
      )}
      <button type="button" aria-controls="caja-regalo"
        onClick={() => {
          const seccion = document.getElementById('caja-regalo')
          seccion?.focus({ preventScroll: true })
          irA(seccion, -92)
        }}
        className="group flex shrink-0 flex-col items-center gap-2 rounded-l-2xl bg-gradient-to-b from-[#9d2838] to-[#641b29] px-2 py-3 text-crema shadow-lg shadow-black/40 ring-1 ring-oro/50 transition-[padding] hover:pr-3.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-oro md:px-2.5 md:py-4">
        <Gift size={20} strokeWidth={2.4} aria-hidden className="transition-transform duration-300 group-hover:-rotate-12" />
        <span className="text-[11px] font-bold tracking-[.12em] uppercase [writing-mode:vertical-rl] rotate-180 md:text-[12px]">Regalá Nuevo Munich</span>
      </button>
    </div>
  )
}
