const CLAVE = 'nm-pago-en-curso'

export function leerIntento() {
  try { return JSON.parse(sessionStorage.getItem(CLAVE)) } catch { return null }
}

export function guardarIntento(intento) {
  try { sessionStorage.setItem(CLAVE, JSON.stringify(intento)) } catch { /* sin almacenamiento */ }
}

export function borrarIntento(referencia) {
  if (leerIntento()?.referencia !== referencia) return
  try { sessionStorage.removeItem(CLAVE) } catch { /* sin almacenamiento */ }
}

export async function huellaCheckout(datos) {
  const bytes = new TextEncoder().encode(JSON.stringify(datos))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}
