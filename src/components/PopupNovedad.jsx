import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

const DURACION = 5000

// Ventana emergente de bienvenida: se cierra con la cruz, el fondo, Escape o sola a los 5 s.
// Mientras el puntero está encima, la cuenta regresiva se pausa.
export default function PopupNovedad({ onCerrar, onAbrirCaja }) {
  const [pausa, setPausa] = useState(false)

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onCerrar])

  const abrirCaja = () => {
    onCerrar()
    onAbrirCaja()
  }

  return (
    <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCerrar}>
      <motion.div role="dialog" aria-modal="true" aria-labelledby="promo-caja-titulo"
        initial={{ opacity: 0, scale: .82, y: 40, rotate: -1.5 }} animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, scale: .94, y: 20 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
        onClick={(e) => e.stopPropagation()}
        onPointerEnter={() => setPausa(true)} onPointerLeave={() => setPausa(false)}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-3xl ring-2 ring-oro/60">

        <div className="relative overflow-hidden rounded-3xl bg-humo">
          <button onClick={abrirCaja} tabIndex={-1} aria-label="Armá tu caja" className="relative block w-full cursor-pointer overflow-hidden">
            <motion.img src="/img/marca/popup-arma-tu-caja.webp" alt="Caja de cartón Nuevo Munich con fiambres envasados"
              width="1200" height="720" className="mx-auto block h-auto max-h-[50dvh] w-full object-contain"
              initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 6, ease: 'easeOut' }} />
            {/* Brillo que cruza la imagen */}
            <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              initial={{ left: '-40%' }} animate={{ left: '130%' }} transition={{ delay: .5, duration: 1.1, ease: 'easeInOut' }} />
          </button>

          <button onClick={onCerrar} aria-label="Cerrar" autoFocus
            className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/30 backdrop-blur transition hover:rotate-90 hover:bg-black/85">
            <X size={20} />
          </button>

          {/* Cuenta regresiva: al terminar cierra la ventana */}
          <div className="h-1 w-full bg-white/10">
            <div className="h-full origin-left bg-gradient-to-r from-munich to-oro"
              style={{ animation: `popup-cuenta ${DURACION}ms linear forwards`, animationPlayState: pausa ? 'paused' : 'running' }}
              onAnimationEnd={onCerrar} />
          </div>

          <div className="p-5 text-center md:px-7">
            <p className="font-pincel text-xl text-oro">Para estas fiestas</p>
            <h2 id="promo-caja-titulo" className="mt-1 font-display text-3xl leading-none text-crema md:text-4xl">Armá tu caja</h2>
            <p className="mt-2 text-sm text-crema/80">Elegí tus favoritos de Nuevo Munich para regalar o compartir.</p>
            <button onClick={abrirCaja} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-munich px-6 text-sm font-bold text-crema transition hover:bg-munich-deep">
              Empezar mi caja
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
