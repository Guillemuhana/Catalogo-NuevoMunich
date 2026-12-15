begin;

do $$
declare
  pedido uuid := gen_random_uuid();
  cantidad_eventos integer;
  tipo_evento text;
begin
  insert into public.pedidos_online(id, huella, cliente, items, total_centavos)
    values (
      pedido,
      'prueba-crm',
      '{"nombre":"Cliente de prueba","email":"cliente@example.test"}',
      '[{"slug":"salame-milan","nombre":"Salame milán","cantidad":1,"precioCentavos":5000000}]',
      5000000
    );

  select count(*) into cantidad_eventos
    from public.crm_orders_outbox where pedido_id = pedido;
  assert cantidad_eventos = 0;

  update public.pedidos_online set estado = 'pagado', mp_id = 'orden-prueba', mp_actualizado_en = now()
    where id = pedido;
  select count(*) into cantidad_eventos
    from public.crm_orders_outbox where pedido_id = pedido;
  assert cantidad_eventos = 1;
  select event_type into tipo_evento
    from public.crm_orders_outbox where pedido_id = pedido;
  assert tipo_evento = 'pedido.confirmado';

  update public.pedidos_online set estado = 'pagado' where id = pedido;
  select count(*) into cantidad_eventos
    from public.crm_orders_outbox where pedido_id = pedido;
  assert cantidad_eventos = 1;

  update public.pedidos_online set estado = 'cancelado' where id = pedido;
  select count(*) into cantidad_eventos
    from public.crm_orders_outbox where pedido_id = pedido;
  assert cantidad_eventos = 2;
  select event_type into tipo_evento
    from public.crm_orders_outbox
    where pedido_id = pedido and event_type = 'pedido.cancelado';
  assert tipo_evento = 'pedido.cancelado';
end;
$$;

rollback;
