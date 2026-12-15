-- El mismo pedido conserva su estado fiscal aunque se repita el webhook.
alter table public.pedidos_online
  add column estado_fiscal text check (estado_fiscal in ('pendiente', 'revision', 'facturado'));

-- Conciliar ventas anteriores antes de considerar una emisión.
update public.pedidos_online set estado_fiscal = 'revision'
where estado in ('pagado', 'reembolsado');

create function public.seguir_facturacion_pedido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado = 'reembolsado' or
     (tg_op = 'UPDATE' and old.estado = 'pagado' and new.estado <> 'pagado') then
    new.estado_fiscal := 'revision';
  elsif new.estado = 'pagado' and new.estado_fiscal is null then
    new.estado_fiscal := case when new.mp_id is not null and new.mp_actualizado_en is not null
      then 'pendiente' else 'revision' end;
  end if;
  return new;
end;
$$;

create trigger seguir_facturacion_pedido
before insert or update of estado on public.pedidos_online
for each row execute function public.seguir_facturacion_pedido();
