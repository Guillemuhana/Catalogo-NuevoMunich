-- Tienda online: precios del servidor, pedidos pagados con Mercado Pago (Checkout Pro / API de Orders)
-- y registro de notificaciones. Solo el backend (service_role) lee y escribe estas tablas.

create extension if not exists pgcrypto;

-- Lista de precios oficial. El navegador nunca define el precio: lo toma el servidor de acá.
create table if not exists public.tienda_precios (
  slug          text primary key,
  precio        numeric(12,2) not null check (precio > 0),
  alicuota_iva  numeric(5,2) check (alicuota_iva is null or alicuota_iva >= 0), -- la define el contador
  activo        boolean not null default true,
  actualizado_at timestamptz not null default now()
);

create table if not exists public.tienda_pedidos (
  id              uuid primary key default gen_random_uuid(),
  intento_id      uuid not null unique,            -- evita pedidos duplicados por doble clic o reintentos
  estado_pago     text not null default 'creado' check (estado_pago in
                    ('creado','pendiente','en_proceso','aprobado','rechazado','cancelado',
                     'reembolsado','reembolsado_parcial','revision','error')),
  estado_detalle  text,
  total           numeric(12,2) not null check (total > 0),
  moneda          text not null default 'ARS' check (moneda = 'ARS'),
  cliente         jsonb not null default '{}'::jsonb, -- nombre, email, teléfono, entrega, dirección
  datos_fiscales  jsonb,                              -- condición IVA, CUIT/DNI (para facturar más adelante)
  mp_order_id     text unique,
  mp_checkout_url text,
  mp_pagado       numeric(12,2),
  aviso_aprobado_at timestamptz,                      -- marca única para no avisar dos veces
  error           text,
  creado_at       timestamptz not null default now(),
  actualizado_at  timestamptz not null default now()
);

create table if not exists public.tienda_pedido_items (
  id          bigint generated always as identity primary key,
  pedido_id   uuid not null references public.tienda_pedidos(id) on delete cascade,
  slug        text not null,
  nombre      text not null,
  cantidad    integer not null check (cantidad between 1 and 50),
  precio_unitario numeric(12,2) not null check (precio_unitario > 0),
  alicuota_iva numeric(5,2)
);
create index if not exists tienda_pedido_items_pedido on public.tienda_pedido_items(pedido_id);

create table if not exists public.tienda_mp_eventos (
  id           bigint generated always as identity primary key,
  request_id   text not null unique,   -- x-request-id de Mercado Pago
  order_id     text,
  accion       text,
  recibido_at  timestamptz not null default now(),
  procesado_at timestamptz,
  error        text
);
create index if not exists tienda_mp_eventos_order on public.tienda_mp_eventos(order_id);

create or replace function public.tienda_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.actualizado_at := now(); return new; end $$;

drop trigger if exists tienda_pedidos_touch on public.tienda_pedidos;
create trigger tienda_pedidos_touch before update on public.tienda_pedidos
  for each row execute function public.tienda_touch();

-- RLS activo y sin políticas: anon y authenticated no ven nada. service_role la saltea.
alter table public.tienda_precios      enable row level security;
alter table public.tienda_pedidos      enable row level security;
alter table public.tienda_pedido_items enable row level security;
alter table public.tienda_mp_eventos   enable row level security;

revoke all on public.tienda_precios, public.tienda_pedidos, public.tienda_pedido_items, public.tienda_mp_eventos
  from anon, authenticated;
