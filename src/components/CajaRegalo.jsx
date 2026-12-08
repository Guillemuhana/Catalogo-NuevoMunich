import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { linkWhatsApp } from '../lib/usePedido'
import MercadoPagoDemo from './MercadoPagoDemo'

const opciones = [
  { nombre: 'Caja Navideña Standard', contenido: 'Contiene 5 productos.' },
  { nombre: 'Caja Navideña de madera con tapa de vidrio', contenido: 'Contiene un vino de calidad, un salame y un embutido (bondiola o lomo).' },
  { nombre: 'Caja Navideña Premium de madera con tapa de vidrio', contenido: 'Contiene 7 productos.' },
]

export default function CajaRegalo() {
  const [seleccion, setSeleccion] = useState(0)
  const opcion = opciones[seleccion]
  const consultaRegalo = linkWhatsApp(
    `¡Hola, Nuevo Munich! Me interesa la opción ${seleccion + 1}, ${opcion.nombre}. ¿Me pasan precio y disponibilidad?`,
  )

  return (
    <section aria-labelledby="caja-regalo-titulo" className="mt-5">
      <div className="grid overflow-hidden rounded-3xl border border-oro/25 bg-[#211714] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-2 content-center items-center gap-3 bg-humo p-4 sm:gap-4 sm:p-6">
          <p className="col-span-2 text-sm font-bold text-crema/80">Caja que aparece en el reel</p>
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
          <fieldset className="mt-5 space-y-2">
            <legend className="mb-2 text-sm font-bold text-crema/80">Elegí tu caja navideña</legend>
            {opciones.map(({ nombre, contenido }, indice) => (
              <label key={nombre} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition hover:border-oro/70 ${seleccion === indice ? 'border-oro bg-oro/10' : 'border-crema/20'}`}>
                <input type="radio" name="caja-navidena" checked={seleccion === indice} onChange={() => setSeleccion(indice)}
                  className="mt-1 size-4 shrink-0 accent-oro" />
                <span>
                  <span className="block text-sm font-bold text-crema">{nombre}</span>
                  <span className="mt-1 block text-sm text-crema/75">{contenido}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={consultaRegalo} target="_blank" rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-oro px-5 py-3 text-sm font-bold text-humo transition hover:bg-crema focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oro">
              Consultar por WhatsApp <ArrowUpRight size={17} aria-hidden />
            </a>
            <MercadoPagoDemo concepto={opcion.nombre} importe={25000} importeDeEjemplo />
          </div>
        </div>
      </div>
    </section>
  )
}
