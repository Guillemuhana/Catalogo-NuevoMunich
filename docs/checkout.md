# Activar el checkout

1. Aplicar el esquema del catálogo, su seed y las migraciones de `supabase/migrations/` en el proyecto Supabase de Nuevo Munich. La tabla `pedidos_online` se consulta desde el panel de Supabase. El estado `pagado` indica un cobro acreditado y verificado. El campo `aviso_chatbot_en` indica cuándo el chatbot confirmó la recepción.
2. Cargar precios finales en pesos en `src/data/venta.js`, por slug y nombre exacto de presentación. Usar la clave vacía para productos sin presentación. Los formatos sin precio se cotizan por WhatsApp. El mínimo es de $50.000.
3. En Vercel configurar `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `TIENDA_URL`. Agregar `SUPABASE_SERVICE_ROLE_KEY`, `MERCADO_PAGO_ACCESS_TOKEN` y `MERCADO_PAGO_WEBHOOK_SECRET` como secretos. Usar el origen HTTPS de la tienda correspondiente a cada entorno.
4. En la aplicación de Mercado Pago, configurar Webhooks para el tópico de órdenes de Checkout Pro. Usar la URL de la tienda con la ruta `/api/mercado-pago-webhook` y guardar su firma secreta en Vercel. Verificar primero una compra con credenciales de prueba y precios de prueba en un entorno aislado.
5. El delivery es gratis para los códigos postales configurados en `plazosEntrega` de `src/data/venta.js`: Córdoba Capital 5000–5022 (72 horas) y los códigos indicados de Punilla (hasta 15 días, según el día de reparto). La cobertura de Villa María aún requiere confirmar sus códigos postales; las consultas de códigos no habilitados se atienden por WhatsApp.
6. Para recibir avisos opcionales del chatbot, configurar en Vercel los secretos `CHATBOT_WEBHOOK_URL` y `CHATBOT_WEBHOOK_TOKEN`. El destino HTTPS debe aceptar un POST JSON autenticado con `Authorization: Bearer`. En el CRM, dirigir los eventos `pedido.pagado` con `canal: venta_online` a la pestaña **Ventas online**. Guardar la información de `pedido` en el registro y mostrar `mensaje` a administración. Deduplicar por `eventoId`, que también llega en `Idempotency-Key`. Responder con 2xx solo cuando el registro haya quedado guardado o encolado para su procesamiento. Usar un destino de pruebas para las compras de prueba.

7. El comprobante por email usa una plantilla de Nuevo Munich con logo, productos, total y entrega; aclara que no tiene validez fiscal. Para activarlo, verificá el dominio del remitente en Resend y configurá `RESEND_API_KEY` y `COMPROBANTE_EMAIL_DESDE` en las variables de servidor de Vercel. Aplicá la migración del comprobante antes de activar el envío. Si falta la configuración, el webhook informa el fallo para que Mercado Pago pueda reintentar; el estado del pago sigue consultándose por separado. `comprobante_email_en` registra cuándo Resend aceptó el envío. La factura electrónica de ARCA requiere una integración fiscal posterior y no la reemplaza este comprobante. [Envío de emails en Resend](https://resend.com/docs/api-reference/emails/send-email)

Documentación del proveedor. [Crear la orden](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order) · [Notificaciones de pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications)

El servidor admite los alias `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `SUPABASE_URL` y `SITIO_URL`. Para probar en Preview con credenciales de prueba, definir `TIENDA_COBROS_HABILITADOS=true` y, si existe, `VITE_PAGOS_ONLINE=true`. Volver a desplegar ese entorno. Mantener los cobros de Production desactivados hasta validar la cuenta, los precios y el webhook.

## Pedidos en el CRM

La tienda guarda el pedido en `pedidos_online` como `pendiente` al iniciar el checkout. La confirmación y los cambios posteriores de estado se reciben en `api/mercado-pago-webhook.js`. La migración `supabase/migrations/202612140002_crm_orders_outbox.sql` agrega una cola transaccional: al cambiar el estado, guarda una copia del evento antes de intentar enviarlo. La falla del CRM no revierte ni bloquea el estado del pedido.

Cuando el estado pasa a `pagado`, se envía `pedido.confirmado`. Las cancelaciones y demás cambios posteriores se envían como `pedido.cancelado` o `pedido.estado_actualizado`. Cada evento tiene un `event_id` estable; los reintentos conservan el mismo `Idempotency-Key`. El CRM debe deduplicar por ese valor y actualizar el pedido usando `order.id`.

Configurar solo en el servidor de Vercel:

- `CRM_ORDERS_WEBHOOK_URL`: URL HTTPS exacta que entregue el CRM. No inventarla. Puede quedar vacía hasta recibirla; los eventos quedan en la cola.
- `CRM_ORDERS_WEBHOOK_SECRET`: secreto compartido con el CRM para verificar HMAC-SHA256.
- `CRON_SECRET`: secreto aleatorio independiente para autenticar el reintento programado de Vercel.

La solicitud firma con HMAC-SHA256 los bytes exactos del cuerpo JSON enviado. Envía `X-CRM-Signature: sha256=<hex>` e `Idempotency-Key: <event_id>`. El secreto solo se usa en el servidor; no se envía en ninguna cabecera.

Esta integración es independiente del aviso existente `CHATBOT_WEBHOOK_URL`. `CRM_ORDERS_WEBHOOK_URL` debe apuntar al endpoint que guarde los eventos `pedido.confirmado` en la sección **Tienda / Pedidos tienda online** del CRM; la tienda no puede seleccionar esa sección desde la interfaz del CRM.

El webhook de Mercado Pago intenta entregar inmediatamente después de actualizar el estado. Si falla, se registra el error y se reintenta con espera creciente mediante `/api/crm-orders-retry`. El proyecto está en Vercel Hobby, cuyo cron solo puede ejecutarse una vez por día; la configuración actual lo programa a las 09:00 UTC. Los reintentos pueden demorarse hasta la siguiente ejecución diaria. La ruta también requiere `Authorization: Bearer <CRON_SECRET>`.

Para probar sin afectar ventas ni el CRM de producción, configurar las variables de Preview con una base Supabase aislada, credenciales de prueba de Mercado Pago y la URL de pruebas que entregue el CRM. Crear el pedido desde la tienda en Preview y comprobar en el CRM de pruebas el evento confirmado y, si se cambia el estado, el evento posterior. No usar la URL de producción del CRM para pedidos de prueba.

El pedido contiene cliente, productos, cantidades, precios unitarios, subtotal calculado, total, método/estado de pago, entrega y comentario. La tabla no guarda envío ni descuentos por separado, así que esos campos no se envían. No se envían datos de tarjeta ni la referencia de la orden de Mercado Pago. Al confirmar la entrega, la copia de datos personales de la cola se elimina; quedan el ID del evento, su estado y el resultado del envío.

## Articulo temporal de prueba en Production

`TIENDA_PRODUCTO_PRUEBA_HABILITADO=true` permite iniciar checkout solo para el articulo oculto `producto-prueba-100`, en una unidad exacta por $100. No requiere que ese SKU exista en `public.productos`; si requiere que `pedidos_online`, Supabase, Mercado Pago y sus secretos esten configurados. Esta bandera no habilita pedidos normales ni modifica la compra minima de $50.000. Aplicar `supabase/migrations/202612150001_checkout_test_minimum_exception.sql` en una base existente para permitir esta fila exacta sin reducir el minimo de las demas. El nombre del pedido incluye `TEST`; confirmar con el CRM que el evento quede identificado como prueba. Desactivarla al terminar la verificacion.

Ante errores HTTP de Mercado Pago, los registros del servidor incluyen solo `error`, `code`, `message` y causas permitidas por el proveedor, con tokens, emails y numeros largos redactados. Nunca registrar el cuerpo completo de error ni cabeceras de autenticacion.
