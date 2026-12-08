import { ArrowUpRight } from 'lucide-react'
import { linkWhatsApp } from '../lib/usePedido'

const surtidoStandard = [
  { nombre: 'Salame tipo Colonia', slug: 'salames-salame-tipo-colonia' },
  { nombre: 'Bondiola', slug: 'feteados-bondiola' },
  { nombre: 'Jamón tipo bávaro cocido', slug: 'feteados-jamon-tipo-bavaro-cocido' },
  { nombre: 'Lomo horneado y ahumado a las finas hierbas', slug: 'feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas' },
  { nombre: 'Cracovia', slug: 'especialidades-cracovia' },
]

export const embutidosCajaMadera = [
  surtidoStandard[1],
  { nombre: 'Lomo', slug: surtidoStandard[3].slug },
]
export const salameCajaMadera = surtidoStandard[0]

export const opcionesCajaEmpresarial = [
  { nombre: 'Caja Navideña Standard', contenido: 'Contiene 5 productos.', surtido: surtidoStandard },
  { nombre: 'Caja Navideña de madera con tapa de vidrio', contenido: 'Contiene un vino de calidad, un salame y un embutido (bondiola o lomo).' },
  { nombre: 'Caja Navideña Premium de madera con tapa de vidrio', contenido: 'Contiene 7 productos.', surtido: [
    ...surtidoStandard,
    { nombre: 'Kassler', slug: 'especialidades-kassler' },
    { nombre: 'Panceta horneada y ahumada', slug: 'especialidades-panceta-horneada-y-ahumada' },
  ] },
]

export default function CajaRegalo({ seleccion, onSeleccion, embutido, onEmbutido }) {
  const opcion = opcionesCajaEmpresarial[seleccion]
  const surtido = opcion.surtido?.map(({ nombre }) => nombre) ?? [
    'Vino de calidad',
    salameCajaMadera.nombre,
    embutidosCajaMadera.find(({ slug }) => slug === embutido).nombre,
  ]
  const consultaRegalo = linkWhatsApp(
    `¡Hola, Nuevo Munich! Quiero realizar un pedido de la opción ${seleccion + 1}, ${opcion.nombre}, con ${surtido.join(', ')}. ¿Me confirman el contenido, precio y disponibilidad?`,
  )

  return (
    <section aria-label="Opciones de caja empresarial" className="mt-4 rounded-2xl border border-oro/25 bg-[#211714] p-4">
      <p className="mb-4 text-sm leading-relaxed text-crema/85">
        Te dejamos estas opciones si tenés que enviar un presente para estar más cerca, para agradecer o para brindar a fin de año. ✨
      </p>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-bold text-crema/80">Elegí tu caja navideña</legend>
        {opcionesCajaEmpresarial.map(({ nombre, contenido }, indice) => (
          <label key={nombre} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition hover:border-oro/70 ${seleccion === indice ? 'border-oro bg-oro/10' : 'border-crema/20'}`}>
            <input type="radio" name="caja-navidena" checked={seleccion === indice} onChange={() => onSeleccion(indice)}
              className="mt-1 size-4 shrink-0 accent-oro" />
            <span>
              <span className="block text-sm font-bold text-crema">Opción {indice + 1} · {nombre}</span>
              <span className="mt-1 block text-sm text-crema/75">{contenido}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {seleccion === 1 && (
        <label className="mt-4 block text-sm font-bold text-crema">
          Elegí el embutido
          <select value={embutido} onChange={(e) => onEmbutido(e.target.value)}
            className="mt-1 block min-h-11 w-full rounded-lg border border-crema/30 bg-humo px-3 text-crema">
            {embutidosCajaMadera.map(({ nombre, slug }) => <option key={slug} value={slug}>{nombre}</option>)}
          </select>
        </label>
      )}
      <p className="mt-4 text-sm font-bold text-crema">{opcion.surtido ? 'Surtido sugerido' : 'Contenido de tu caja'}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-crema/80">
        {surtido.map((nombre) => <li key={nombre}>{nombre}</li>)}
      </ul>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href={consultaRegalo} target="_blank" rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-oro px-5 py-3 text-sm font-bold text-humo transition hover:bg-crema focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-oro">
          Realizar pedido <ArrowUpRight size={17} aria-hidden />
        </a>
        <button type="button" disabled
          className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-full border border-[#73d4ff]/40 px-4 py-2 text-sm font-bold text-[#a7e5ff]/85">
          <img src="/img/marca/mercado-pago.svg" alt="" width="26" height="26" />
          Pagar con Mercado Pago
        </button>
      </div>
    </section>
  )
}
