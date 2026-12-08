import { ArrowUpRight } from 'lucide-react'
import { linkWhatsApp } from '../lib/usePedido'
import MercadoPagoDemo from './MercadoPagoDemo'

const consultaRegalo = linkWhatsApp(
  '¡Hola, Nuevo Munich! Vi la caja empresarial en el catálogo. ¿Me pasan precio, opciones de armado y disponibilidad?',
)

export default function CajaRegalo() {
  return (
    <section aria-labelledby="caja-regalo-titulo" className="mt-5">
      <div className="grid overflow-hidden rounded-3xl border border-oro/25 bg-[#211714] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-2 items-center gap-3 bg-humo p-4 sm:gap-4 sm:p-6">
          <figure>
            <img src="/img/marca/caja-regalo.webp" alt="Tapa negra con ilustraciones y el logo rojo de Nuevo Munich"
              width="360" height="254" decoding="async" className="h-auto w-full rounded-lg" />
            <figcaption className="mt-2 text-sm text-crema/75">Tapa de la caja</figcaption>
          </figure>
          <figure>
            <img src="/img/marca/caja-regalo-abierta.webp" alt="Caja negra abierta con fiambres envasados sobre relleno de papel"
              width="330" height="380" decoding="async" className="h-auto w-full rounded-lg" />
            <figcaption className="mt-2 text-sm text-crema/75">Caja abierta</figcaption>
          </figure>
        </div>
        <div className="self-center p-6 sm:p-10 lg:p-14">
          <h2 id="caja-regalo-titulo" className="font-display text-4xl leading-none text-crema sm:text-5xl lg:text-6xl">
            Caja empresarial
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-crema/80 sm:text-lg">
            La caja negra del reel lleva la tapa ilustrada con el logo rojo de Nuevo Munich. Los fiambres van envasados y acomodados sobre relleno de papel.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={consultaRegalo} target="_blank" rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-oro px-5 py-3 text-sm font-bold text-humo transition hover:bg-crema focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oro">
              Consultar por WhatsApp <ArrowUpRight size={17} aria-hidden />
            </a>
            <MercadoPagoDemo concepto="Caja empresarial Nuevo Munich" importe={25000} importeDeEjemplo />
          </div>
        </div>
      </div>
    </section>
  )
}
