import { ArrowUpRight } from 'lucide-react'
import { linkWhatsApp } from '../lib/usePedido'
import MercadoPagoDemo from './MercadoPagoDemo'

const consultaRegalo = linkWhatsApp(
  '¡Hola, Nuevo Munich! Vi la caja de regalo en el catálogo. ¿Me pasan precio, opciones de armado y disponibilidad?',
)

export default function CajaRegalo() {
  return (
    <section id="caja-regalo" tabIndex={-1} aria-labelledby="caja-regalo-titulo" className="mx-auto mt-10 max-w-7xl scroll-mt-24 px-5 md:mt-16 md:px-8">
      <div className="grid overflow-hidden rounded-3xl border border-oro/25 bg-[#211714] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <img src="/img/marca/caja-regalo.webp" alt="Tapa negra de la caja de regalo con el logo rojo de Nuevo Munich"
          width="360" height="254" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        <div className="self-center p-6 sm:p-10 lg:p-14">
          <h2 id="caja-regalo-titulo" className="font-display text-4xl leading-none text-crema sm:text-5xl lg:text-6xl">
            Regalá la caja<br className="hidden lg:block" /> de Nuevo Munich
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-crema/80 sm:text-lg">
            Elegí fiambres y especialidades a gusto para un regalo personal o de empresa.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={consultaRegalo} target="_blank" rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-oro px-5 py-3 text-sm font-bold text-humo transition hover:bg-crema focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oro">
              Consultar por WhatsApp <ArrowUpRight size={17} aria-hidden />
            </a>
            <MercadoPagoDemo concepto="Caja de regalo Nuevo Munich" importe={25000} importeDeEjemplo />
          </div>
        </div>
      </div>
    </section>
  )
}
