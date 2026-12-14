import { renderToString } from 'react-dom/server'
import App from '../src/App.jsx'
import { categorias, productos } from '../src/data/seed.js'

export function renderizar(vista) {
  return renderToString(<App vistaInicial={vista} datosIniciales={{ categorias, productos }} />)
}
