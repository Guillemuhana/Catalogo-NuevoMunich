import { ArrowUpRight } from 'lucide-react'
import { linkWhatsApp } from '../lib/usePedido'
import MercadoPagoDemo from './MercadoPagoDemo'

export const opcionesCajaEmpresarial = [
  { nombre: 'Caja Navideña Standard', contenido: 'Contiene 5 productos.' },
  { nombre: 'Caja Navideña de madera con tapa de vidrio', contenido: 'Contiene un vino de calidad, un salame y un embutido (bondiola o lomo).' },
  { nombre: 'Caja Navideña Premium de madera con tapa de vidrio', contenido: 'Contiene 7 productos.' },
]

export default function CajaRegalo({ seleccion, onSeleccion }) {
  const opcion = opcionesCajaEmpresarial[seleccion]
  const consultaRegalo = linkWhatsApp(
    `¡Hola, Nuevo Munich! Me interesa la opción ${seleccion + 1}, ${opcion.nombre}. ¿Me pasan precio y disponibilidad?`,
  )

  return (
    <section aria-label="Opciones de caja empresarial" className="mt-4 rounded-2xl border border-oro/25 bg-[#211714] p-4">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-bold text-crema/80">Elegí tu caja navideña</legend>
        {opcionesCajaEmpresarial.map(({ nombre, contenido }, indice) => (
          <label key={nombre} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition hover:border-oro/70 ${seleccion === indice ? 'border-oro bg-oro/10' : 'border-crema/20'}`}>
            <input type="radio" name="caja-navidena" checked={seleccion === indice} onChange={() => onSeleccion(indice)}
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
    </section>
  )
}
