-- Borrador para revisión. Fuera de migraciones. ROLLBACK evita persistir cambios.
BEGIN;
DO $$
DECLARE cantidad integer;
BEGIN
  UPDATE public.tienda_precios AS t
  SET precio = lista.precio
  FROM (VALUES
    ('feteados-bondiola', 10000),
    ('feteados-arrollado-de-pollo', 8000),
    ('feteados-panceta-cocida-ahumada-salada', 10000),
    ('feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas', 12000),
    ('feteados-lomo-de-cerdo-cocido', 10000),
    ('feteados-jamon-tipo-bavaro-cocido', 10000),
    ('feteados-jamon-cocido', 10000),
    ('feteados-jamon-tipo-asado', 10000),
    ('feteados-arrollado-criollo', 9000),
    ('jamones-jamon-cocido-con-cuero', 80000),
    ('jamones-jamon-tipo-asado', 80000),
    ('jamones-jamon-cocido-tipo-bavaro', 40000),
    ('jamones-lomo-de-cerdo-horneado-y-ahumado', 20000),
    ('arrollados-arrollado-de-pollo', 45000),
    ('arrollados-arrollado-criollo', 45000),
    ('arrollados-matambre-arrollado', 50000),
    ('salames-salame-tipo-alpino-ahumado-picado-grueso', 15000),
    ('salames-salame-tipo-colonia', 20000),
    ('salames-salame-holstein-ahumado-picado-fino', 15000),
    ('salames-salame-pepperoni', 18000),
    ('linea-ogianco-arrollado-de-pollo-ogianco', 35000),
    ('linea-ogianco-matambre-arrollado-ogianco', 40000),
    ('linea-ogianco-salchicha-tipo-viena-ogianco-10-cm', 8000),
    ('linea-ogianco-salchicha-tipo-viena-ogianco-23-cm', 10000),
    ('salchichas-salchicha-tipo-hungara-copetin', 9000),
    ('salchichas-salchicha-tipo-frankfurt', 13000),
    ('salchichas-salchicha-tipo-viena-copetin', 8000),
    ('salchichas-salchicha-tipo-knackwurst', 11000),
    ('salchichas-salchicha-tipo-hungara', 14000),
    ('salchichas-salchicha-tipo-weisswurst', 14000),
    ('salchichas-salchicha-tipo-viena', 12000),
    ('salchichas-rosca-polaca', 15000),
    ('especialidades-bondiola', 20000),
    ('especialidades-cracovia', 45000),
    ('especialidades-kassler', 20000),
    ('especialidades-leberkase', 38000),
    ('especialidades-leberwurst', 9000),
    ('especialidades-panceta-horneada-y-ahumada', 15000),
    ('especialidades-salchichon-ahumado', 32000)
  ) AS lista(slug, precio)
  WHERE t.slug = lista.slug AND t.precio = 1500;
  GET DIAGNOSTICS cantidad = ROW_COUNT;
  IF cantidad <> 39 THEN
    RAISE EXCEPTION 'Se esperaban 39 precios de prueba, se encontraron %', cantidad;
  END IF;
END $$;
SELECT slug, precio FROM public.tienda_precios ORDER BY slug;
ROLLBACK;
