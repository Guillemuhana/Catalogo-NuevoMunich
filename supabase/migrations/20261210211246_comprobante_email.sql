alter table public.pedidos_online
  add column if not exists comprobante_email_reservado_en timestamptz,
  add column if not exists comprobante_email_en timestamptz;
