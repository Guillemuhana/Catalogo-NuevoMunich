import { AnimatePresence, motion, LayoutGroup, MotionConfig } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import Header from './components/Header'
import Hero from './components/Hero'
import Categorias from './components/Categorias'
import CategoryNav from './components/CategoryNav'
import CategorySection from './components/CategorySection'
import ProductModal from './components/ProductModal'
import PedidoDrawer from './components/PedidoDrawer'
import EstadoPedido from './components/EstadoPedido'
import { borrarIntento, huellaCheckout, leerIntento } from './lib/checkout'
import SearchOverlay from './components/SearchOverlay'
import FoodTruck from './components/FoodTruck'
import Negocios from './components/Negocios'
import Footer from './components/Footer'
import ArmaTuCaja from './components/ArmaTuCaja'
import Recetas from './components/Recetas'
import Instagram from './components/Instagram'
import CatalogoPdf from './components/CatalogoPdf'
import { Progreso } from './components/Efectos'
import { cargarCatalogo } from './lib/data'
import { iniciarScroll, pausarScroll } from './lib/scroll'
import { usePedido } from './lib/usePedido'
import { marca } from './data/seed'
import { paginas } from './data/paginas'

function Intro() {
  return (
    <motion.div className="fixed inset-0 z-[70] flex items-center justify-center bg-humo"
      exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: .9, ease: [.76, 0, .24, 1] }}>
      <motion.img src={marca.logo} alt="Nuevo Munich" className="h-28 md:h-36"
        initial={{ opacity: 0, scale: .85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .8 }} />
    </motion.div>
  )
}

export default function App({ vistaInicial = 'inicio', datosIniciales = null }) {
  const [data, setData] = useState(datosIniciales)
  const [intro, setIntro] = useState(!datosIniciales && vistaInicial === 'inicio')
  const [activa, setActiva] = useState(null)
  const [abierto, setAbierto] = useState(null)
  const [verPedido, setVerPedido] = useState(false)
  const [verBuscar, setVerBuscar] = useState(false)
  const [referenciaPago, setReferenciaPago] = useState(() => typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('pedido'))
  const [verCaja, setVerCaja] = useState(() => typeof location !== 'undefined' && location.hash === '#caja')
  const vista = vistaInicial
  const pedido = usePedido()
  const { items: itemsPedido, vaciar } = pedido
  const cerrarCaja = useCallback(() => setVerCaja(false), [])
  const abrirCaja = () => { setAbierto(null); setVerCaja(true) }
  const cerrarEstado = () => {
    if (!referenciaPago) return
    const url = new URL(location.href)
    for (const key of ['pedido', 'collection_id', 'collection_status', 'payment_id', 'status', 'external_reference', 'payment_type', 'merchant_order_id', 'preference_id', 'site_id', 'processing_mode', 'merchant_account_id', 'order_id']) {
      url.searchParams.delete(key)
    }
    history.replaceState(null, '', url)
    setReferenciaPago(null)
  }

  const confirmarPedido = useCallback(async (referencia) => {
    const intento = leerIntento()
    if (intento?.referencia !== referencia) return
    const huella = await huellaCheckout(itemsPedido)
    if (leerIntento()?.referencia !== referencia) return
    if (huella === intento.carrito) vaciar()
    borrarIntento(referencia)
  }, [itemsPedido, vaciar])

  const volverAlInicio = () => {
    cerrarEstado()
    if (vista !== 'inicio') location.assign(paginas.inicio.ruta)
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => iniciarScroll(), [])
  useEffect(() => {
    const t0 = Date.now()
    cargarCatalogo().then((d) => {
      setData(d)
      // Deep link: #p=slug abre el producto (para compartir por WhatsApp)
      const m = location.hash.match(/p=([\w-]+)/)
      const p = m && d.productos.find((x) => x.slug === m[1])
      if (p) setAbierto(p)
      setTimeout(() => setIntro(false), Math.max(0, 1300 - (Date.now() - t0)))
    })
  }, [])

  const categorias = useMemo(() => (data?.categorias || []).slice().sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)), [data])
  const productos = useMemo(() => (data?.productos || []).filter((producto) => !producto.soloPrueba), [data])
  const catMap = useMemo(() => Object.fromEntries(categorias.map((c) => [c.slug, c])), [categorias])
  const porCat = useMemo(() => {
    const m = {}
    productos.forEach((p) => (m[p.categoria] ||= []).push(p))
    return m
  }, [productos])
  const conteo = useMemo(() => Object.fromEntries(Object.entries(porCat).map(([k, v]) => [k, v.length])), [porCat])

  // Scroll-spy de categorías
  useEffect(() => {
    if (!categorias.length) return
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActiva(e.target.dataset.seccion)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    document.querySelectorAll('[data-seccion]').forEach((s) => io.observe(s))
    return () => io.disconnect()
  }, [categorias, vista])

  useEffect(() => {
    if (!productos.length) return
    const hash = abierto ? `#p=${abierto.slug}` : verCaja ? '#caja' : ''
    history.replaceState(null, '', location.pathname + location.search + hash)
  }, [abierto, productos, verCaja])

  // ⌘K / Ctrl+K y "/" abren la búsqueda
  useEffect(() => {
    const k = (e) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/input|textarea/i.test(e.target.tagName))) {
        e.preventDefault(); setVerBuscar(true)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const hayOverlay = !!abierto || verPedido || verBuscar || verCaja
  useEffect(() => {
    pausarScroll(hayOverlay)
    document.documentElement.style.overflow = hayOverlay ? 'hidden' : ''
  }, [hayOverlay])

  // La caja armada pasa entera al pedido y se abre para completar los datos
  const pedirCaja = useCallback((lineas) => {
    lineas.forEach((l) => pedido.agregar(l.producto, l.presentacion, l.cantidad, { deCaja: true }))
    setVerCaja(false)
    setVerPedido(true)
  }, [pedido])

  const pedirCajaEmpresarial = (caja) => {
    pedido.agregar(caja)
    setVerCaja(false)
    setVerPedido(true)
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="grain">
      <AnimatePresence>{intro && <Intro key="intro" />}</AnimatePresence>
      <Progreso />

      <Header total={pedido.total} onBuscar={() => setVerBuscar(true)} onPedido={() => setVerPedido(true)}
        vista={referenciaPago ? null : vista} />

      {data && (
        <LayoutGroup>
          {referenciaPago ? (
            <EstadoPedido referencia={referenciaPago} onConfirmado={confirmarPedido} onVolver={(estado) => {
              if (estado === 'rechazado' || estado === 'cancelado' || estado === 'reembolsado') borrarIntento(referenciaPago)
              volverAlInicio()
            }} />
          ) : vista === 'catalogo' ? (
            <main id="catalogo" className="pt-24 md:pt-28">
              <Categorias categorias={categorias} />
              <CatalogoPdf />
              <CategoryNav categorias={categorias} activa={activa} conteo={conteo} />
              <div className="mx-auto max-w-7xl px-5 md:px-8">
                {categorias.map((c, i) => porCat[c.slug]?.length ? (
                  <CategorySection key={c.slug} categoria={c} productos={porCat[c.slug]} numero={i + 1}
                    onAbrir={setAbierto} />
                ) : null)}
              </div>
            </main>
          ) : vista === 'inicio' ? (
            <main><Hero onCaja={abrirCaja} /></main>
          ) : (
            <main key={vista} className="flow-root pb-16">
              {vista === 'recetas' && <Recetas productos={productos} onAbrir={setAbierto} />}
              {vista === 'negocios' && <Negocios />}
              {vista === 'foodtruck' && <FoodTruck />}
              {vista === 'contacto' && <><Footer /><Instagram /></>}
            </main>
          )}

          <AnimatePresence>
            {abierto && (
              <ProductModal key="modal" producto={abierto} categoria={catMap[abierto.categoria]}
                relacionados={(porCat[abierto.categoria] || []).filter((p) => p.slug !== abierto.slug).slice(0, 8)}
                onCerrar={() => setAbierto(null)} onAbrir={setAbierto} onAgregar={(presentacion) => {
                  pedido.agregar(abierto, presentacion)
                  setAbierto(null)
                  setVerPedido(true)
                }} />
            )}
          </AnimatePresence>
        </LayoutGroup>
      )}

      <AnimatePresence>
        {data && verCaja && <ArmaTuCaja key="caja" categorias={categorias} productos={productos} onPedir={pedirCaja}
          onPedirEmpresarial={pedirCajaEmpresarial} onCerrar={cerrarCaja} />}
      </AnimatePresence>
      <AnimatePresence>{verPedido && <PedidoDrawer key="pedido" pedido={pedido} onCaja={() => { setVerPedido(false); abrirCaja() }} onCerrar={() => setVerPedido(false)} />}</AnimatePresence>
      <AnimatePresence>
        {verBuscar && <SearchOverlay key="buscar" productos={productos} catMap={catMap} onCerrar={() => setVerBuscar(false)} onAbrir={setAbierto} />}
      </AnimatePresence>

    </div>
    </MotionConfig>
  )
}
