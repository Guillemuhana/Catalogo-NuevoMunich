alter table public.pedidos_online
  add column if not exists actualizado_en timestamptz not null default now();

create or replace function public.tocar_pedidos_online_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists pedidos_online_actualizado_en on public.pedidos_online;
create trigger pedidos_online_actualizado_en
before update on public.pedidos_online
for each row execute function public.tocar_pedidos_online_actualizado_en();

create table public.crm_orders_outbox (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_online(id),
  event_type text not null check (event_type in (
    'pedido.confirmado', 'pedido.cancelado', 'pedido.estado_actualizado'
  )),
  snapshot jsonb not null,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  delivered_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

alter table public.crm_orders_outbox enable row level security;
revoke all on public.crm_orders_outbox from public, anon, authenticated;
grant select, insert, update on public.crm_orders_outbox to service_role;

create index crm_orders_outbox_pending_idx
  on public.crm_orders_outbox (next_attempt_at, created_at)
  where delivered_at is null;

create or replace function public.encolar_cambio_pedido_crm()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tipo_evento text;
begin
  if tg_op = 'UPDATE' then
    if new.estado is not distinct from old.estado then
      return new;
    end if;
  elsif new.estado <> 'pagado' then
    return new;
  end if;

  tipo_evento := case
    when new.estado = 'pagado' then 'pedido.confirmado'
    when new.estado = 'cancelado' then 'pedido.cancelado'
    else 'pedido.estado_actualizado'
  end;

  insert into public.crm_orders_outbox (pedido_id, event_type, snapshot)
  values (
    new.id,
    tipo_evento,
    jsonb_build_object(
      'id', new.id,
      'creado_en', new.creado_en,
      'actualizado_en', new.actualizado_en,
      'estado', new.estado,
      'cliente', new.cliente,
      'items', new.items,
      'total_centavos', new.total_centavos
    )
  );
  return new;
end;
$$;

create trigger pedidos_online_crm_outbox
after insert or update of estado on public.pedidos_online
for each row execute function public.encolar_cambio_pedido_crm();

create or replace function public.claim_crm_orders_outbox(p_limit integer default 10)
returns table (
  event_id uuid,
  event_type text,
  snapshot jsonb,
  created_at timestamptz,
  lease_id uuid,
  attempt_count integer
)
language sql
security definer
set search_path = ''
as $$
  with candidatos as (
    select o.id
    from public.crm_orders_outbox as o
    where o.delivered_at is null
      and o.next_attempt_at <= pg_catalog.now()
      and (o.lease_until is null or o.lease_until < pg_catalog.now())
    order by o.created_at
    for update skip locked
    limit least(greatest(coalesce(p_limit, 10), 1), 25)
  ),
  reclamados as (
    update public.crm_orders_outbox as o
    set lease_id = gen_random_uuid(),
        lease_until = pg_catalog.now() + interval '30 seconds',
        attempt_count = o.attempt_count + 1
    from candidatos as c
    where o.id = c.id
    returning o.id, o.event_type, o.snapshot, o.created_at, o.lease_id, o.attempt_count
  )
  select r.id, r.event_type, r.snapshot, r.created_at, r.lease_id, r.attempt_count
  from reclamados as r;
$$;

create or replace function public.mark_crm_orders_outbox_delivered(
  p_event_id uuid,
  p_lease_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected integer;
begin
  update public.crm_orders_outbox
  set delivered_at = pg_catalog.now(),
      snapshot = '{}'::jsonb,
      lease_id = null,
      lease_until = null,
      last_error = null
  where id = p_event_id
    and lease_id = p_lease_id
    and delivered_at is null;
  get diagnostics affected = row_count;
  return affected = 1;
end;
$$;

create or replace function public.retry_crm_orders_outbox(
  p_event_id uuid,
  p_lease_id uuid,
  p_error text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected integer;
begin
  update public.crm_orders_outbox
  set next_attempt_at = pg_catalog.now() + pg_catalog.make_interval(
        secs => least(86400, (60 * power(2, least(attempt_count - 1, 10)))::integer)
      ),
      lease_id = null,
      lease_until = null,
      last_error = left(coalesce(p_error, 'delivery_failed'), 160)
  where id = p_event_id
    and lease_id = p_lease_id
    and delivered_at is null;
  get diagnostics affected = row_count;
  return affected = 1;
end;
$$;

revoke all on function public.claim_crm_orders_outbox(integer) from public, anon, authenticated;
revoke all on function public.mark_crm_orders_outbox_delivered(uuid, uuid) from public, anon, authenticated;
revoke all on function public.retry_crm_orders_outbox(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_crm_orders_outbox(integer) to service_role;
grant execute on function public.mark_crm_orders_outbox_delivered(uuid, uuid) to service_role;
grant execute on function public.retry_crm_orders_outbox(uuid, uuid, text) to service_role;
