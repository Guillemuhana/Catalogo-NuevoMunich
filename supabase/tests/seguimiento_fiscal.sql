begin;
do $$
declare
  pedido uuid := gen_random_uuid();
  fiscal text;
begin
  insert into public.pedidos_online(id, huella, cliente, items, total_centavos, mp_id)
    values (pedido, 'prueba', '{}', '[]', 5000000, pedido::text)
    returning estado_fiscal into fiscal;
  assert fiscal is null;
  update public.pedidos_online set estado = 'pagado', mp_actualizado_en = now()
    where id = pedido returning estado_fiscal into fiscal;
  assert fiscal is not distinct from 'pendiente';
  update public.pedidos_online set estado_fiscal = 'facturado' where id = pedido;
  update public.pedidos_online set estado = 'pagado' where id = pedido returning estado_fiscal into fiscal;
  assert fiscal is not distinct from 'facturado';
  update public.pedidos_online set estado = 'reembolsado' where id = pedido returning estado_fiscal into fiscal;
  assert fiscal is not distinct from 'revision';
end;
$$;
rollback;
