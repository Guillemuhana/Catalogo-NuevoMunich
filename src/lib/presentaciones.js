export function mostrarPresentacion(presentacion = '') {
  return presentacion.replace(/(?:\baprox\.?\s+)?\b\d+(?:[.,]\d+)?\s*(?:kg|g)\b(?:\s+aprox\.?)?/gi,
    (peso) => /\baprox\b/i.test(peso) ? peso : `${peso} aprox.`)
}
