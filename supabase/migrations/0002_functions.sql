-- DESIGNER DIARY: business logic. Money, stock and status changes happen only here.

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'admin')
$$;

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, email, phone)
  values (new.id, left(new.raw_user_meta_data->>'full_name', 120), new.email, new.phone)
  on conflict (id) do nothing;
  insert into user_roles (user_id, role) values (new.id, 'customer') on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Return reserved stock to inventory (idempotent per order)
create or replace function release_order_stock(p_order_id uuid, p_actor uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  update orders set stock_released = true where id = p_order_id and not stock_released;
  if not found then return; end if;
  for r in select variant_id, quantity from order_items
           where order_id = p_order_id and variant_id is not null order by variant_id loop
    update product_variants set stock = stock + r.quantity where id = r.variant_id;
    insert into inventory_movements (variant_id, change, reason, order_id, created_by)
    values (r.variant_id, r.quantity, 'order_released', p_order_id, p_actor);
  end loop;
end $$;

-- Cancel unpaid, unconfirmed orders whose reservation window has passed
create or replace function release_expired_orders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from orders
           where status = 'pending_confirmation' and payment_status = 'unpaid'
             and reservation_expires_at is not null and reservation_expires_at < now()
           for update skip locked loop
    update orders set status = 'cancelled' where id = r.id;
    perform release_order_stock(r.id);
    insert into order_events (order_id, event, note) values (r.id, 'cancelled', 'Reservation expired');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Place an order atomically. Prices and stock are read from the database, never from the client.
create or replace function place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s store_settings; o orders; v record; item record;
  v_user uuid := nullif(p->>'user_id','')::uuid;
  v_key uuid := (p->>'idempotency_key')::uuid;
  v_method payment_method := coalesce(p->>'payment_method','whatsapp_upi')::payment_method;
  v_phone text := p->'customer'->>'phone';
  v_subtotal numeric(10,2) := 0; v_discount numeric(10,2) := 0; v_shipping numeric(10,2) := 0;
  v_lines jsonb := '[]'; v_id uuid := gen_random_uuid(); v_number text;
begin
  -- Serialise retries of the same submission
  perform pg_advisory_xact_lock(hashtext(v_key::text));
  select * into o from orders where idempotency_key = v_key;
  if found then
    return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'access_token', o.access_token, 'duplicate', true);
  end if;

  perform release_expired_orders();
  select * into s from store_settings where id;

  if v_method = 'cod' and not s.cod_enabled then
    raise exception 'COD_DISABLED: Cash on Delivery is not available' using errcode = 'P0001';
  end if;
  if jsonb_array_length(coalesce(p->'items','[]')) = 0 then
    raise exception 'EMPTY_CART: Your bag is empty' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('phone:' || v_phone));
  if (select count(*) from orders where phone = v_phone and status = 'pending_confirmation' and payment_status = 'unpaid') >= 3 then
    raise exception 'TOO_MANY_PENDING: You already have 3 orders awaiting confirmation. Please message us on WhatsApp.' using errcode = 'P0001';
  end if;

  -- Lock variants in a stable order to prevent overselling and deadlocks
  for item in
    select (x->>'variant_id')::uuid as variant_id, sum((x->>'quantity')::int)::int as quantity
    from jsonb_array_elements(p->'items') x group by 1 order by 1
  loop
    if item.quantity < 1 or item.quantity > 10 then
      raise exception 'BAD_QUANTITY: Quantity must be between 1 and 10 per item' using errcode = 'P0001';
    end if;
    select pv.id, pv.stock, pv.sku, pv.size, pv.color, pv.is_active as variant_active,
           pr.id as product_id, pr.name, pr.price, pr.sale_price,
           (pr.is_active and pr.archived_at is null and c.is_active) as product_active,
           (select url from product_images i where i.product_id = pr.id order by sort_order, created_at limit 1) as image_url
      into v
      from product_variants pv
      join products pr on pr.id = pv.product_id
      join categories c on c.id = pr.category_id
     where pv.id = item.variant_id
       for update of pv;
    if not found or not v.variant_active or not v.product_active then
      raise exception 'UNAVAILABLE: An item in your bag is no longer available' using errcode = 'P0001';
    end if;
    if v.stock < item.quantity then
      raise exception 'OUT_OF_STOCK: Only % left of %', v.stock, v.name using errcode = 'P0001';
    end if;

    v_subtotal := v_subtotal + v.price * item.quantity;
    v_discount := v_discount + (v.price - coalesce(v.sale_price, v.price)) * item.quantity;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v.product_id, 'variant_id', v.id, 'name', v.name,
      'label', nullif(concat_ws(' / ', v.color, v.size), ''), 'sku', v.sku, 'image', v.image_url,
      'list', v.price, 'unit', coalesce(v.sale_price, v.price), 'qty', item.quantity);
  end loop;

  if s.free_shipping_threshold is null or v_subtotal - v_discount < s.free_shipping_threshold then
    v_shipping := s.shipping_fee;
  end if;

  -- The client sends the total it showed; refuse if prices or shipping changed meanwhile
  if (p->>'expected_total') is not null and (p->>'expected_total')::numeric <> v_subtotal - v_discount + v_shipping then
    raise exception 'PRICE_CHANGED: Prices have changed. Please review your updated total.' using errcode = 'P0001';
  end if;

  v_number := 'DD-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' || nextval('order_number_seq');

  insert into orders (id, order_number, user_id, idempotency_key, customer_name, phone, email,
    address_line1, address_line2, city, state, pincode, delivery_instructions,
    subtotal, discount, shipping, total, payment_method, reservation_expires_at)
  values (v_id, v_number, v_user, v_key, p->'customer'->>'full_name', v_phone, nullif(p->'customer'->>'email',''),
    p->'address'->>'line1', nullif(p->'address'->>'line2',''), p->'address'->>'city', p->'address'->>'state',
    p->'address'->>'pincode', nullif(p->>'delivery_instructions',''),
    v_subtotal, v_discount, v_shipping, v_subtotal - v_discount + v_shipping, v_method,
    case when s.reservation_hours > 0 and v_method <> 'cod' then now() + make_interval(hours => s.reservation_hours) end)
  returning * into o;

  for item in select * from jsonb_to_recordset(v_lines)
      as l(product_id uuid, variant_id uuid, name text, label text, sku text, image text, list numeric, unit numeric, qty int) loop
    insert into order_items (order_id, product_id, variant_id, product_name, variant_label, sku, image_url, list_price, unit_price, quantity, line_total)
    values (v_id, item.product_id, item.variant_id, item.name, item.label, item.sku, item.image, item.list, item.unit, item.qty, item.unit * item.qty);
    update product_variants set stock = stock - item.qty where id = item.variant_id;
    insert into inventory_movements (variant_id, change, reason, order_id)
    values (item.variant_id, -item.qty, 'order_reserved', v_id);
  end loop;

  insert into order_events (order_id, event) values (v_id, 'pending_confirmation');

  if v_user is not null then
    delete from cart_items ci using carts c
     where ci.cart_id = c.id and c.user_id = v_user
       and ci.variant_id in (select variant_id from order_items where order_id = v_id);
  end if;

  return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'access_token', o.access_token, 'duplicate', false);
end $$;

create or replace function set_order_status(p_order_id uuid, p_status order_status, p_actor uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND: Order not found' using errcode = 'P0001'; end if;
  if not (
    (o.status = 'pending_confirmation' and p_status in ('confirmed','cancelled')) or
    (o.status = 'confirmed'  and p_status in ('processing','cancelled')) or
    (o.status = 'processing' and p_status in ('shipped','cancelled')) or
    (o.status = 'shipped'    and p_status in ('delivered','cancelled'))
  ) then
    raise exception 'BAD_TRANSITION: Cannot move an order from % to %', o.status, p_status using errcode = 'P0001';
  end if;
  if p_status in ('shipped','delivered') and o.payment_method = 'whatsapp_upi' and o.payment_status <> 'paid' then
    raise exception 'UNPAID: Verify the payment before shipping a prepaid order' using errcode = 'P0001';
  end if;
  update orders set status = p_status,
         reservation_expires_at = case when p_status = 'pending_confirmation' then reservation_expires_at end
   where id = p_order_id;
  if p_status = 'cancelled' then perform release_order_stock(p_order_id, p_actor); end if;
  insert into order_events (order_id, event, note, actor_id) values (p_order_id, p_status::text, p_note, p_actor);
end $$;

-- Manual payment verification by an administrator
create or replace function set_payment_status(p_order_id uuid, p_status payment_status, p_actor uuid,
  p_method text default null, p_reference text default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'NOT_FOUND: Order not found' using errcode = 'P0001'; end if;
  if not ((o.payment_status = 'unpaid' and p_status = 'paid') or
          (o.payment_status = 'paid' and p_status in ('unpaid','refunded'))) then
    raise exception 'BAD_TRANSITION: Cannot change payment from % to %', o.payment_status, p_status using errcode = 'P0001';
  end if;
  if p_status = 'paid' and o.status = 'cancelled' then
    raise exception 'CANCELLED: A cancelled order cannot be marked paid' using errcode = 'P0001';
  end if;
  update orders set payment_status = p_status,
         reservation_expires_at = case when p_status = 'paid' then null else reservation_expires_at end
   where id = p_order_id;
  insert into payment_records (order_id, status, amount, method, reference, note, recorded_by)
  values (p_order_id, p_status, o.total, p_method, p_reference, p_note, p_actor);
  insert into order_events (order_id, event, note, actor_id) values (p_order_id, 'payment_' || p_status::text, p_note, p_actor);
end $$;

-- Create or update a product with its variants and images in one transaction.
-- Stock for an existing variant changes only when the submitted "stock" differs from "original_stock",
-- and is applied as a delta so that concurrent orders are not overwritten.
create or replace function save_product(p jsonb, p_actor uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id','')::uuid; v record; v_vid uuid; v_keep uuid[] := '{}'; v_delta int;
begin
  if v_id is null then
    insert into products (name, slug, description, category_id, price, sale_price, sku, is_active, is_featured, is_new_arrival, is_bestseller)
    values (p->>'name', p->>'slug', coalesce(p->>'description',''), (p->>'category_id')::uuid, (p->>'price')::numeric,
      nullif(p->>'sale_price','')::numeric, p->>'sku', (p->>'is_active')::boolean, (p->>'is_featured')::boolean,
      (p->>'is_new_arrival')::boolean, (p->>'is_bestseller')::boolean)
    returning id into v_id;
  else
    update products set name = p->>'name', slug = p->>'slug', description = coalesce(p->>'description',''),
      category_id = (p->>'category_id')::uuid, price = (p->>'price')::numeric, sale_price = nullif(p->>'sale_price','')::numeric,
      sku = p->>'sku', is_active = (p->>'is_active')::boolean, is_featured = (p->>'is_featured')::boolean,
      is_new_arrival = (p->>'is_new_arrival')::boolean, is_bestseller = (p->>'is_bestseller')::boolean
    where id = v_id and archived_at is null;
    if not found then raise exception 'NOT_FOUND: Product not found' using errcode = 'P0001'; end if;
  end if;

  select coalesce(array_agg((x->>'id')::uuid), '{}') into v_keep
    from jsonb_array_elements(p->'variants') x where coalesce(x->>'id','') <> '';
  -- Remove dropped variants; keep (deactivated) any that appear on orders
  update product_variants pv set is_active = false
   where pv.product_id = v_id and not (pv.id = any(v_keep))
     and exists (select 1 from order_items oi where oi.variant_id = pv.id);
  delete from product_variants pv
   where pv.product_id = v_id and not (pv.id = any(v_keep))
     and not exists (select 1 from order_items oi where oi.variant_id = pv.id);

  for v in select * from jsonb_to_recordset(p->'variants')
      as x(id text, sku text, size text, color text, color_hex text, stock int, original_stock int, is_active boolean) loop
    if coalesce(v.id,'') = '' then
      insert into product_variants (product_id, sku, size, color, color_hex, stock, is_active)
      values (v_id, v.sku, nullif(v.size,''), nullif(v.color,''), nullif(v.color_hex,''), v.stock, coalesce(v.is_active,true))
      returning id into v_vid;
      if v.stock <> 0 then
        insert into inventory_movements (variant_id, change, reason, created_by) values (v_vid, v.stock, 'initial_stock', p_actor);
      end if;
    else
      v_delta := v.stock - coalesce(v.original_stock, v.stock);
      update product_variants set sku = v.sku, size = nullif(v.size,''), color = nullif(v.color,''),
        color_hex = nullif(v.color_hex,''), is_active = coalesce(v.is_active,true), stock = greatest(stock + v_delta, 0)
      where id = v.id::uuid and product_id = v_id;
      if not found then raise exception 'NOT_FOUND: Variant not found' using errcode = 'P0001'; end if;
      if v_delta <> 0 then
        insert into inventory_movements (variant_id, change, reason, created_by) values (v.id::uuid, v_delta, 'admin_adjustment', p_actor);
      end if;
    end if;
  end loop;

  delete from product_images where product_id = v_id;
  insert into product_images (product_id, url, storage_path, alt, color, sort_order)
  select v_id, x->>'url', nullif(x->>'storage_path',''), nullif(x->>'alt',''), nullif(x->>'color',''), (n - 1)::int
    from jsonb_array_elements(coalesce(p->'images','[]')) with ordinality as t(x, n);
  return v_id;
end $$;

-- Products that appear on orders are archived rather than destroyed
create or replace function delete_product(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from order_items where product_id = p_id) then
    update products set is_active = false, archived_at = now(),
      slug = slug || '-archived-' || left(id::text, 8), sku = sku || '-ARCHIVED-' || left(id::text, 8)
    where id = p_id and archived_at is null;
    update product_variants set is_active = false, sku = sku || '-ARCHIVED-' || left(id::text, 8)
    where product_id = p_id and sku not like '%-ARCHIVED-%';
    delete from cart_items where variant_id in (select id from product_variants where product_id = p_id);
    return 'archived';
  end if;
  delete from products where id = p_id;
  if not found then raise exception 'NOT_FOUND: Product not found' using errcode = 'P0001'; end if;
  return 'deleted';
end $$;

-- Set (p_mode='set') or add (p_mode='merge') cart quantities, capped by stock and the per-item limit
create or replace function upsert_cart_items(p_user uuid, p_items jsonb, p_mode text default 'set') returns void
language plpgsql security definer set search_path = public as $$
declare v_cart uuid; i record; v_stock int; v_qty int;
begin
  insert into carts (user_id) values (p_user) on conflict (user_id) do update set updated_at = now() returning id into v_cart;
  for i in select (x->>'variant_id')::uuid as variant_id, sum((x->>'quantity')::int)::int as quantity
           from jsonb_array_elements(p_items) x group by 1 loop
    select stock into v_stock from product_variants where id = i.variant_id and is_active;
    v_qty := i.quantity;
    if p_mode = 'merge' then
      -- Keep the larger quantity so repeated merges never inflate the bag
      v_qty := greatest(v_qty, coalesce((select quantity from cart_items where cart_id = v_cart and variant_id = i.variant_id), 0));
    end if;
    v_qty := least(v_qty, coalesce(v_stock, 0), 10);
    if v_qty <= 0 then
      delete from cart_items where cart_id = v_cart and variant_id = i.variant_id;
    else
      insert into cart_items (cart_id, variant_id, quantity) values (v_cart, i.variant_id, v_qty)
      on conflict (cart_id, variant_id) do update set quantity = excluded.quantity;
    end if;
  end loop;
end $$;

create or replace function admin_dashboard_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total_orders',     (select count(*) from orders),
    'verified_revenue', (select coalesce(sum(total),0) from orders where payment_status = 'paid'),
    'pending_orders',   (select count(*) from orders where status = 'pending_confirmation'),
    'unpaid_orders',    (select count(*) from orders where payment_status = 'unpaid' and status <> 'cancelled'),
    'completed_orders', (select count(*) from orders where status = 'delivered'),
    'total_customers',  (select count(*) from profiles p where not exists (select 1 from user_roles r where r.user_id = p.id and r.role = 'admin')),
    'total_products',   (select count(*) from products where archived_at is null),
    'low_stock', (select coalesce(jsonb_agg(t), '[]') from (
        select pv.id, pv.sku, pv.stock, pv.size, pv.color, pr.name, pr.id as product_id
        from product_variants pv join products pr on pr.id = pv.product_id
        where pv.is_active and pr.archived_at is null and pv.stock <= (select low_stock_threshold from store_settings where id)
        order by pv.stock, pr.name limit 50) t)
  )
$$;

-- Server-only functions: callable with the service-role key, never from the browser
do $$ declare f text;
begin
  foreach f in array array[
    'handle_new_user()','release_order_stock(uuid,uuid)','release_expired_orders()','place_order(jsonb)',
    'set_order_status(uuid,order_status,uuid,text)','set_payment_status(uuid,payment_status,uuid,text,text,text)',
    'save_product(jsonb,uuid)','delete_product(uuid)','upsert_cart_items(uuid,jsonb,text)','admin_dashboard_stats()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
