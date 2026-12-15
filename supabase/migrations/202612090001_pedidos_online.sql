create table public.pedidos_online (
  id uuid primary key,
  huella text not null,
  cliente jsonb not null,
  items jsonb not null,
  total_centavos bigint not null check (total_centavos >= 5000000),
  mp_id text unique,
  checkout_url text,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'pagado', 'rechazado', 'cancelado', 'reembolsado', 'revision')),
  mp_actualizado_en timestamptz,
  creado_en timestamptz not null default now()
);

alter table public.pedidos_online enable row level security;
revoke all on public.pedidos_online from public, anon, authenticated;
grant select, insert, update on public.pedidos_online to service_role;
create index pedidos_online_estado_creado_idx on public.pedidos_online (estado, creado_en desc);
