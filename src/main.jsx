import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-unicase/400.css'
import '@fontsource/cormorant-unicase/600.css'
import '@fontsource/cormorant-unicase/700.css'
import '@fontsource/inria-sans/300.css'
import '@fontsource/inria-sans/400.css'
import '@fontsource/inria-sans/700.css'
import '@fontsource/kaushan-script/400.css'
import '@fontsource/caveat/600.css'
import './index.css'
import App from './App.jsx'
import Candado from './components/Candado.jsx'
import { vistaDeRuta } from './data/paginas.js'
import { categorias, productos } from './data/seed.js'

const entorno = import.meta.env.VITE_DEPLOY_ENV
const publico = import.meta.env.VITE_CATALOGO_PUBLICO === 'true' && (!entorno || entorno === 'production')
const esPedido = new URLSearchParams(location.search).has('pedido')
const app = <App vistaInicial={vistaDeRuta(location.pathname)} datosIniciales={publico && !esPedido ? { categorias, productos } : null} />

if (esPedido && publico) {
  const robots = document.querySelector('meta[name="robots"]')
  robots?.setAttribute('content', 'noindex, follow')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {publico ? app : <Candado>{app}</Candado>}
  </StrictMode>,
)
