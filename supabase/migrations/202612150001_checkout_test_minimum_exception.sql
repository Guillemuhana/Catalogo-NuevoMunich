alter table public.pedidos_online
  drop constraint if exists pedidos_online_total_centavos_check,
  add constraint pedidos_online_total_centavos_check
  check (
    total_centavos >= 5000000
    or (
      total_centavos = 10000
      and items = '[{"slug":"producto-prueba-100","presentacion":"Unidad de prueba","cantidad":1,"nombre":"TEST - Producto de prueba ($100)","precioCentavos":10000}]'::jsonb
    )
  );
