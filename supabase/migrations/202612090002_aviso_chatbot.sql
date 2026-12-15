alter table public.pedidos_online
  add column aviso_chatbot_en timestamptz,
  add column aviso_chatbot_reservado_en timestamptz;
