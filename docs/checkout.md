# Pagos online con Mercado Pago

Cobro de la **caja armada** con Checkout Pro (API de Orders). La plata va a la cuenta de **Cristian**: la app "Nuevo Munich Tienda Online" se creó dentro de su cuenta, con Guille como colaborador (rol Desarrollador web).

Está todo **apagado por defecto**. Con las variables vacías, la tienda recibe pedidos por WhatsApp. La demostración solo se muestra en Preview.

## Cómo funciona

1. El cliente arma la caja y toca **Pagar con Mercado Pago**.
2. `POST /api/checkout` recibe solo los productos y las cantidades. **El precio lo toma el servidor** de la tabla `tienda_precios`. Si falta el precio de algún producto, no cobra.
3. Se guarda el pedido y se crea la orden en Mercado Pago, en pesos. Como clave de idempotencia se usa el id del pedido.
4. El cliente paga en Mercado Pago y vuelve a `/?pedido=<id>&resultado=...`. Ahí `EstadoPedido` consulta el estado hasta que se acredita.
5. Mercado Pago avisa a `POST /api/mercado-pago-webhook`. El webhook:
   - valida la firma `x-signature`;
   - descarta las notificaciones repetidas (`x-request-id`);
   - consulta la orden en la API, sin confiar en el cuerpo de la notificación;
   - verifica que la **cuenta receptora** sea la de Cristian (`MP_COLLECTOR_ID`), que el importe coincida y que `external_reference` sea el pedido. Si algo no coincide, el pedido queda en `revision`;
   - si el pago está aprobado, avisa **una sola vez** al chatbot (n8n) y manda el comprobante por correo (Resend). Si alguno de los dos falla, el pago no se frena;
   - si algo falla, responde 500 para que Mercado Pago reintente.

| Estado interno | Estado en Mercado Pago |
| --- | --- |
| `pendiente` | `created` |
| `en_proceso` | `processing`, `action_required` |
| `aprobado` | `processed` / `accredited` |
| `rechazado` | `failed` |
| `cancelado` | `canceled`, `expired` |
| `reembolsado` / `reembolsado_parcial` | `refunded` / `processed` + `partially_refunded` |
| `revision` | Cuenta, importe o referencia que no coinciden, o un estado desconocido |
| `error` | No se pudo crear la orden. El reintento usa la misma clave |

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `api/checkout.js`, `api/mercado-pago-webhook.js`, `api/estado-pedido.js` | Funciones de Vercel |
| `server/pedidos.js` | Lógica de checkout, webhook y estado |
| `server/precios.js` | Valida el carrito y calcula el total con los precios del servidor |
| `server/mercadoPago.js` | Cliente de la API de Orders (crear, consultar, reembolsar) y validación de la firma |
| `server/avisoChatbot.js`, `server/comprobanteEmail.js` | Avisos opcionales |
| `server/repo.js` | Supabase con `service_role` |
| `supabase/migrations/20261214120000_tienda_pagos.sql` | Tablas con RLS y sin acceso público |
| `src/lib/checkout.js`, `src/components/PagarMercadoPago.jsx`, `src/components/EstadoPedido.jsx` | Frontend |
| `tests/pagos.test.js` | 17 pruebas con Mercado Pago, Supabase, n8n y Resend simulados |

## Para activarlo (en este orden)

1. **Supabase:** correr la migración en un proyecto **de pruebas**. El proyecto actual también tiene el CRM, PECIFA y otros sistemas.
2. **Precios:** cargar en `tienda_precios` los precios **reales** confirmados por Cristian. Con los pagos apagados, los pedidos por WhatsApp usan src/data/preciosCatalogo.js.
3. **Mercado Pago (prueba):** en la app, ir a *Webhooks* > modo Prueba, poner `https://<sitio>/api/mercado-pago-webhook`, elegir el evento **Order** y copiar la clave secreta en `MP_WEBHOOK_SECRET`.
4. **Vercel (Preview):** cargar las variables de `.env.example` con las credenciales **de prueba**, `TIENDA_COBROS_HABILITADOS=1` y `VITE_PAGOS_ONLINE=1`.
5. Configurar MP_COLLECTOR_ID con el identificador del vendedor del entorno de prueba y volver a desplegar la rama. Probar con las cuentas y tarjetas de prueba de Mercado Pago: aprobado, rechazado y pendiente.
6. Recién después, credenciales de producción en Production, con autorización de Cristian.

`npm test` corre las pruebas sin red.

## Estado de la prueba (14/12)

- `tienda_precios` tiene **precios de prueba de $1.500 para los 39 productos**. Antes de cobrar de verdad, reemplazarlos por la lista real (`update ... set precio = ...` o borrar y cargar).
- Las variables están cargadas solo para la rama `pagos-mercadopago` (Preview). Producción no cambió.
- `GET /api/precios` devuelve los precios activos para que la web muestre los mismos importes que se cobran.

## Pendiente

- **Reembolsos desde un panel:** el cliente ya tiene `reembolsar()`, pero falta la pantalla privada para usarlo (fase 7).
- **Factura ARCA:** no se emite factura fiscal. El correo es solo un comprobante de pago. Las tablas ya guardan la alícuota por producto y los datos fiscales, para facturar con WSFEv1 en la próxima etapa.
- **Envío:** no se cobra online; se coordina por WhatsApp, como antes.
- **Límite de pedidos por IP:** no está implementado. Si aparece abuso, agregar uno en `/api/checkout`.

## Revisión de pagos-vscode

El checkout usa SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, MP_COLLECTOR_ID, SITIO_URL, TIENDA_COBROS_HABILITADOS y VITE_PAGOS_ONLINE. Los dos interruptores requieren el valor 1. La variable VITE se incorpora durante la compilación. Las variables de Preview restringidas a otra rama no se heredan. Configurar el evento Order en Mercado Pago para /api/mercado-pago-webhook. Las integraciones opcionales de catálogo, correo y CRM son independientes.

[Revisar los 39 precios](precios-caja.md). El [borrador SQL](precios-caja.sql) termina en ROLLBACK. No se aplica durante el despliegue.

## Dominio de producción

Usar `https://www.tienda-nuevomunich.com` como SITIO_URL sin barra final. En Mercado Pago, registrar el evento Order en `https://www.tienda-nuevomunich.com/api/mercado-pago-webhook` y guardar la firma de producción en MP_WEBHOOK_SECRET. Preview conserva su propia URL y firma.
