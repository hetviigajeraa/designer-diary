-- Designer Diary: complete database setup (migrations 0001-0004 + sample products).
-- Paste into the Supabase SQL Editor of a NEW, EMPTY project and run ONCE.
begin;

-- ===== migrations/0001_schema.sql =====
-- DESIGNER DIARY: core schema
create extension if not exists pgcrypto;

create type app_role       as enum ('admin', 'customer');
create type order_status   as enum ('pending_confirmation','confirmed','processing','shipped','delivered','cancelled');
create type payment_status as enum ('unpaid','paid','refunded');
create type payment_method as enum ('whatsapp_upi','cod');

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text check (char_length(full_name) <= 120),
  email      text,
  phone      text check (char_length(phone) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_roles (
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table addresses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  full_name  text not null check (char_length(full_name) between 2 and 120),
  phone      text not null check (phone ~ '^[6-9][0-9]{9}$'),
  line1      text not null check (char_length(line1) between 5 and 200),
  line2      text check (char_length(line2) <= 200),
  city       text not null check (char_length(city) between 2 and 80),
  state      text not null check (char_length(state) between 2 and 80),
  pincode    text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index addresses_user_idx on addresses(user_id);
create unique index addresses_one_default on addresses(user_id) where is_default;

create table categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_url   text,
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table products (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 2 and 160),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description    text not null default '',
  category_id    uuid not null references categories(id) on delete restrict,
  price          numeric(10,2) not null check (price > 0),
  sale_price     numeric(10,2) check (sale_price > 0),
  sku            text not null unique,
  is_active      boolean not null default true,
  is_featured    boolean not null default false,
  is_new_arrival boolean not null default false,
  is_bestseller  boolean not null default false,
  archived_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint sale_below_price check (sale_price is null or sale_price < price)
);
create index products_category_idx on products(category_id) where is_active;
create index products_created_idx  on products(created_at desc);

create table product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references products(id) on delete cascade,
  url          text not null,
  storage_path text,
  alt          text,
  color        text,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);
create index product_images_product_idx on product_images(product_id, sort_order);

create table product_variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  sku        text not null unique,
  size       text,
  color      text,
  color_hex  text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  stock      int not null default 0 check (stock >= 0),
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_variants_product_idx on product_variants(product_id);
create unique index product_variants_option_uq
  on product_variants(product_id, coalesce(size,''), coalesce(color,'')) where is_active;

create table carts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table cart_items (
  id         uuid primary key default gen_random_uuid(),
  cart_id    uuid not null references carts(id) on delete cascade,
  variant_id uuid not null references product_variants(id) on delete cascade,
  quantity   int not null check (quantity between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, variant_id)
);

create table wishlists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table wishlist_items (
  id          uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references wishlists(id) on delete cascade,
  product_id  uuid not null references products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (wishlist_id, product_id)
);

create table store_settings (
  id                      boolean primary key default true check (id),
  whatsapp_number         text check (whatsapp_number ~ '^[1-9][0-9]{10,14}$'),
  whatsapp_name           text,
  shipping_fee            numeric(10,2) not null default 79 check (shipping_fee >= 0),
  free_shipping_threshold numeric(10,2) default 1499 check (free_shipping_threshold >= 0),
  cod_enabled             boolean not null default false,
  reservation_hours       int not null default 48 check (reservation_hours between 0 and 720),
  low_stock_threshold     int not null default 5 check (low_stock_threshold >= 0),
  announcement            text default 'Free shipping on orders above ₹1,499',
  payment_instructions    text not null default 'We confirm your order on WhatsApp and share WhatsApp Pay / UPI details there. Pay only after our team confirms. Your order stays unpaid until we verify the payment.',
  contact_email           text,
  contact_phone           text,
  contact_address         text,
  instagram_url           text,
  facebook_url            text,
  pinterest_url           text,
  return_policy           text,
  updated_at              timestamptz not null default now()
);
insert into store_settings (id) values (true);

create sequence order_number_seq start 1001;

create table orders (
  id                     uuid primary key default gen_random_uuid(),
  order_number           text not null unique,
  user_id                uuid references auth.users(id) on delete set null,
  access_token           uuid not null default gen_random_uuid(),
  idempotency_key        uuid not null unique,
  customer_name          text not null,
  phone                  text not null,
  email                  text,
  address_line1          text not null,
  address_line2          text,
  city                   text not null,
  state                  text not null,
  pincode                text not null,
  delivery_instructions  text,
  subtotal               numeric(10,2) not null check (subtotal >= 0),
  discount               numeric(10,2) not null default 0 check (discount >= 0),
  shipping               numeric(10,2) not null default 0 check (shipping >= 0),
  total                  numeric(10,2) not null check (total >= 0),
  status                 order_status not null default 'pending_confirmation',
  payment_status         payment_status not null default 'unpaid',
  payment_method         payment_method not null default 'whatsapp_upi',
  reservation_expires_at timestamptz,
  stock_released         boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint total_adds_up check (total = subtotal - discount + shipping)
);
create index orders_user_idx    on orders(user_id, created_at desc);
create index orders_status_idx  on orders(status, created_at desc);
create index orders_payment_idx on orders(payment_status);
create index orders_created_idx on orders(created_at desc);
create index orders_phone_idx   on orders(phone);

create table order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references orders(id) on delete cascade,
  product_id    uuid references products(id) on delete set null,
  variant_id    uuid references product_variants(id) on delete set null,
  product_name  text not null,
  variant_label text,
  sku           text not null,
  image_url     text,
  list_price    numeric(10,2) not null,
  unit_price    numeric(10,2) not null,
  quantity      int not null check (quantity > 0),
  line_total    numeric(10,2) not null,
  created_at    timestamptz not null default now()
);
create index order_items_order_idx   on order_items(order_id);
create index order_items_variant_idx on order_items(variant_id);

-- Order timeline (status and payment events)
create table order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references orders(id) on delete cascade,
  event      text not null,
  note       text,
  actor_id   uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on order_events(order_id, created_at);

-- Internal admin notes (never exposed to customers)
create table order_notes (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references orders(id) on delete cascade,
  note       text not null check (char_length(note) between 1 and 2000),
  author_id  uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_notes_order_idx on order_notes(order_id);

create table payment_records (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders(id) on delete cascade,
  status      payment_status not null,
  amount      numeric(10,2) not null,
  method      text,
  reference   text,
  note        text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index payment_records_order_idx on payment_records(order_id);

create table inventory_movements (
  id         uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  change     int not null,
  reason     text not null check (reason in ('order_reserved','order_released','admin_adjustment','initial_stock')),
  order_id   uuid references orders(id) on delete set null,
  note       text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index inventory_movements_variant_idx on inventory_movements(variant_id, created_at desc);

create table newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique check (email = lower(email) and position('@' in email) > 1),
  created_at timestamptz not null default now()
);

do $$ declare t text;
begin
  foreach t in array array['profiles','addresses','categories','products','product_variants','carts','cart_items','store_settings','orders'] loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- Flattened listing used for filtering, sorting and search
create view product_listing with (security_invoker = true) as
select p.id, p.name, p.slug, p.description, p.sku, p.price, p.sale_price,
       coalesce(p.sale_price, p.price) as effective_price,
       p.is_featured, p.is_new_arrival, p.is_bestseller, p.created_at,
       c.slug as category_slug, c.name as category_name,
       (select i.url from product_images i where i.product_id = p.id order by i.sort_order, i.created_at limit 1) as image_url,
       (select i.url from product_images i where i.product_id = p.id order by i.sort_order, i.created_at offset 1 limit 1) as hover_image_url,
       coalesce((select array_agg(distinct v.size)  from product_variants v where v.product_id = p.id and v.is_active and v.size  is not null), '{}') as sizes,
       coalesce((select array_agg(distinct v.color) from product_variants v where v.product_id = p.id and v.is_active and v.color is not null), '{}') as colors,
       coalesce((select sum(v.stock) from product_variants v where v.product_id = p.id and v.is_active), 0)::int as total_stock,
       lower(p.name || ' ' || p.description || ' ' || c.name || ' ' || p.sku) as search_text
from products p
join categories c on c.id = p.category_id
where p.is_active and c.is_active and p.archived_at is null;


-- ===== migrations/0002_functions.sql =====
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


-- ===== migrations/0003_rls.sql =====
-- DESIGNER DIARY: Row Level Security
do $$ declare t text;
begin
  foreach t in array array['profiles','user_roles','addresses','categories','products','product_images','product_variants',
    'carts','cart_items','wishlists','wishlist_items','store_settings','orders','order_items','order_events','order_notes',
    'payment_records','inventory_movements','newsletter_subscribers'] loop
    execute format('alter table %I enable row level security', t);
    -- Start from zero privileges, then grant exactly what the browser may do
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;
revoke all on product_listing from anon, authenticated;
grant select on product_listing to anon, authenticated, service_role;
grant usage, select on sequence order_number_seq to service_role;

-- Public catalogue
grant select on categories, products, product_images, product_variants, store_settings to anon, authenticated;
create policy categories_read on categories for select using (is_active or is_admin());
create policy products_read   on products   for select using ((is_active and archived_at is null) or is_admin());
create policy images_read     on product_images for select using (
  exists (select 1 from products p where p.id = product_id));
create policy variants_read   on product_variants for select using (
  is_admin() or (is_active and exists (select 1 from products p where p.id = product_id)));
create policy settings_read   on store_settings for select using (true);

-- Administrators manage the catalogue and settings
grant insert, update, delete on categories, products, product_images, product_variants to authenticated;
grant update on store_settings to authenticated;
create policy categories_admin on categories for all to authenticated using (is_admin()) with check (is_admin());
create policy products_admin   on products   for all to authenticated using (is_admin()) with check (is_admin());
create policy images_admin     on product_images for all to authenticated using (is_admin()) with check (is_admin());
create policy variants_admin   on product_variants for all to authenticated using (is_admin()) with check (is_admin());
create policy settings_admin   on store_settings for update to authenticated using (is_admin()) with check (is_admin());

-- Customer-owned data
grant select on profiles, user_roles to authenticated;
grant update (full_name, phone) on profiles to authenticated;
create policy profiles_own_read   on profiles for select to authenticated using (id = auth.uid() or is_admin());
create policy profiles_own_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy roles_own_read      on user_roles for select to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on addresses, carts, cart_items, wishlists, wishlist_items to authenticated;
create policy addresses_own   on addresses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addresses_admin on addresses for select to authenticated using (is_admin());
create policy carts_own       on carts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy cart_items_own  on cart_items for all to authenticated
  using (exists (select 1 from carts c where c.id = cart_id and c.user_id = auth.uid()))
  with check (exists (select 1 from carts c where c.id = cart_id and c.user_id = auth.uid()));
create policy wishlists_own   on wishlists for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy wishlist_items_own on wishlist_items for all to authenticated
  using (exists (select 1 from wishlists w where w.id = wishlist_id and w.user_id = auth.uid()))
  with check (exists (select 1 from wishlists w where w.id = wishlist_id and w.user_id = auth.uid()));

-- Orders: browsers can only READ their own. All writes go through server functions.
grant select (id, order_number, user_id, customer_name, phone, email, address_line1, address_line2, city, state, pincode,
  delivery_instructions, subtotal, discount, shipping, total, status, payment_status, payment_method, created_at, updated_at)
  on orders to authenticated;
grant select on order_items, order_events, order_notes, payment_records, inventory_movements, newsletter_subscribers to authenticated;
create policy orders_read      on orders for select to authenticated using (user_id = auth.uid() or is_admin());
create policy order_items_read on order_items for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id));
create policy events_admin     on order_events for select to authenticated using (is_admin());
create policy notes_admin      on order_notes for select to authenticated using (is_admin());
create policy payments_admin   on payment_records for select to authenticated using (is_admin());
create policy movements_admin  on inventory_movements for select to authenticated using (is_admin());
create policy newsletter_admin on newsletter_subscribers for select to authenticated using (is_admin());


-- ===== migrations/0004_storage.sql =====
-- Public bucket for product media. Only administrators may write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create policy "product images are public" on storage.objects for select using (bucket_id = 'product-images');
create policy "admins upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy "admins update product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy "admins delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());


-- ===== seed.sql =====
-- SAMPLE DATA ONLY. Replace with your real catalogue from the admin dashboard.
-- Safe to run once on a new project.

insert into categories (name, slug, description, image_url, sort_order) values
('Shirts','shirts','Crisp, relaxed and made for layering.','/art/cat-shirts.svg',1),
('T-Shirts','t-shirts','Everyday tees with a point of view.','/art/cat-t-shirts.svg',2),
('Tote Bags','tote-bags','Roomy carry-alls for desk, class and weekend.','/art/cat-tote-bags.svg',3),
('Accessories','accessories','Small things that finish the look.','/art/cat-accessories.svg',4);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('The Margin Oversized Shirt','the-margin-oversized-shirt','The Margin Oversized Shirt is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='shirts'),1499,1199,'DD-001',true,true,true,now() - interval '13 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/the-margin-oversized-shirt-ivory.svg','Ivory','The Margin Oversized Shirt in Ivory',0),('/art/the-margin-oversized-shirt-detail.svg','Ivory','The Margin Oversized Shirt, detail',1),('/art/the-margin-oversized-shirt-ink.svg','Ink','The Margin Oversized Shirt in Ink',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-001-IVORY-XS','XS','Ivory','#F1EADB',4),('DD-001-IVORY-S','S','Ivory','#F1EADB',9),('DD-001-IVORY-M','M','Ivory','#F1EADB',12),('DD-001-IVORY-L','L','Ivory','#F1EADB',7),('DD-001-IVORY-XL','XL','Ivory','#F1EADB',3),('DD-001-INK-XS','XS','Ink','#25242B',0),('DD-001-INK-S','S','Ink','#25242B',9),('DD-001-INK-M','M','Ink','#25242B',12),('DD-001-INK-L','L','Ink','#25242B',7),('DD-001-INK-XL','XL','Ink','#25242B',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Ledger Stripe Shirt','ledger-stripe-shirt','Ledger Stripe Shirt is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='shirts'),1399,null,'DD-002',false,true,false,now() - interval '12 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/ledger-stripe-shirt-sky.svg','Sky','Ledger Stripe Shirt in Sky',0),('/art/ledger-stripe-shirt-detail.svg','Sky','Ledger Stripe Shirt, detail',1)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-002-SKY-XS','XS','Sky','#B9CDE0',4),('DD-002-SKY-S','S','Sky','#B9CDE0',9),('DD-002-SKY-M','M','Sky','#B9CDE0',12),('DD-002-SKY-L','L','Sky','#B9CDE0',7),('DD-002-SKY-XL','XL','Sky','#B9CDE0',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Cherry Note Satin Shirt','cherry-note-satin-shirt','Cherry Note Satin Shirt is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='shirts'),1799,1499,'DD-003',true,false,true,now() - interval '11 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/cherry-note-satin-shirt-cherry.svg','Cherry','Cherry Note Satin Shirt in Cherry',0),('/art/cherry-note-satin-shirt-detail.svg','Cherry','Cherry Note Satin Shirt, detail',1)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-003-CHERRY-XS','XS','Cherry','#7E1F2B',4),('DD-003-CHERRY-S','S','Cherry','#7E1F2B',9),('DD-003-CHERRY-M','M','Cherry','#7E1F2B',12),('DD-003-CHERRY-L','L','Cherry','#7E1F2B',7),('DD-003-CHERRY-XL','XL','Cherry','#7E1F2B',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Field Notes Linen Shirt','field-notes-linen-shirt','Field Notes Linen Shirt is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='shirts'),1699,null,'DD-004',false,true,false,now() - interval '10 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/field-notes-linen-shirt-sage.svg','Sage','Field Notes Linen Shirt in Sage',0),('/art/field-notes-linen-shirt-detail.svg','Sage','Field Notes Linen Shirt, detail',1),('/art/field-notes-linen-shirt-sand.svg','Sand','Field Notes Linen Shirt in Sand',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-004-SAGE-XS','XS','Sage','#97A58A',4),('DD-004-SAGE-S','S','Sage','#97A58A',9),('DD-004-SAGE-M','M','Sage','#97A58A',12),('DD-004-SAGE-L','L','Sage','#97A58A',7),('DD-004-SAGE-XL','XL','Sage','#97A58A',3),('DD-004-SAND-XS','XS','Sand','#CDB594',0),('DD-004-SAND-S','S','Sand','#CDB594',9),('DD-004-SAND-M','M','Sand','#CDB594',12),('DD-004-SAND-L','L','Sand','#CDB594',7),('DD-004-SAND-XL','XL','Sand','#CDB594',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Footnote Baby Tee','footnote-baby-tee','Footnote Baby Tee is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='t-shirts'),699,549,'DD-005',true,false,true,now() - interval '9 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/footnote-baby-tee-milk.svg','Milk','Footnote Baby Tee in Milk',0),('/art/footnote-baby-tee-detail.svg','Milk','Footnote Baby Tee, detail',1),('/art/footnote-baby-tee-cocoa.svg','Cocoa','Footnote Baby Tee in Cocoa',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-005-MILK-XS','XS','Milk','#F5F0E6',4),('DD-005-MILK-S','S','Milk','#F5F0E6',9),('DD-005-MILK-M','M','Milk','#F5F0E6',12),('DD-005-MILK-L','L','Milk','#F5F0E6',7),('DD-005-MILK-XL','XL','Milk','#F5F0E6',3),('DD-005-COCOA-XS','XS','Cocoa','#5B3E31',0),('DD-005-COCOA-S','S','Cocoa','#5B3E31',9),('DD-005-COCOA-M','M','Cocoa','#5B3E31',12),('DD-005-COCOA-L','L','Cocoa','#5B3E31',7),('DD-005-COCOA-XL','XL','Cocoa','#5B3E31',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Dear Diary Boxy Tee','dear-diary-boxy-tee','Dear Diary Boxy Tee is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='t-shirts'),799,null,'DD-006',false,true,true,now() - interval '8 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/dear-diary-boxy-tee-black.svg','Black','Dear Diary Boxy Tee in Black',0),('/art/dear-diary-boxy-tee-detail.svg','Black','Dear Diary Boxy Tee, detail',1),('/art/dear-diary-boxy-tee-butter.svg','Butter','Dear Diary Boxy Tee in Butter',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-006-BLACK-XS','XS','Black','#1C1B1D',4),('DD-006-BLACK-S','S','Black','#1C1B1D',9),('DD-006-BLACK-M','M','Black','#1C1B1D',12),('DD-006-BLACK-L','L','Black','#1C1B1D',7),('DD-006-BLACK-XL','XL','Black','#1C1B1D',3),('DD-006-BUTTER-XS','XS','Butter','#EFD98F',0),('DD-006-BUTTER-S','S','Butter','#EFD98F',9),('DD-006-BUTTER-M','M','Butter','#EFD98F',12),('DD-006-BUTTER-L','L','Butter','#EFD98F',7),('DD-006-BUTTER-XL','XL','Butter','#EFD98F',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Rose Entry Fitted Tee','rose-entry-fitted-tee','Rose Entry Fitted Tee is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='t-shirts'),649,null,'DD-007',false,true,false,now() - interval '7 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/rose-entry-fitted-tee-rose.svg','Rose','Rose Entry Fitted Tee in Rose',0),('/art/rose-entry-fitted-tee-detail.svg','Rose','Rose Entry Fitted Tee, detail',1)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-007-ROSE-XS','XS','Rose','#D78C93',4),('DD-007-ROSE-S','S','Rose','#D78C93',9),('DD-007-ROSE-M','M','Rose','#D78C93',12),('DD-007-ROSE-L','L','Rose','#D78C93',7),('DD-007-ROSE-XL','XL','Rose','#D78C93',3)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('The Everyday Canvas Tote','the-everyday-canvas-tote','The Everyday Canvas Tote is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='tote-bags'),999,799,'DD-008',true,false,true,now() - interval '6 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/the-everyday-canvas-tote-natural.svg','Natural','The Everyday Canvas Tote in Natural',0),('/art/the-everyday-canvas-tote-detail.svg','Natural','The Everyday Canvas Tote, detail',1),('/art/the-everyday-canvas-tote-black.svg','Black','The Everyday Canvas Tote in Black',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-008-NATURAL',null::text,'Natural','#E4D5B7',18),('DD-008-BLACK',null::text,'Black','#222023',13)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Weekend Entry Maxi Tote','weekend-entry-maxi-tote','Weekend Entry Maxi Tote is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='tote-bags'),1299,null,'DD-009',false,true,false,now() - interval '5 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/weekend-entry-maxi-tote-olive.svg','Olive','Weekend Entry Maxi Tote in Olive',0),('/art/weekend-entry-maxi-tote-detail.svg','Olive','Weekend Entry Maxi Tote, detail',1)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-009-OLIVE',null::text,'Olive','#66683F',18)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Cherry Pocket Mini Tote','cherry-pocket-mini-tote','Cherry Pocket Mini Tote is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='tote-bags'),749,null,'DD-010',true,false,false,now() - interval '4 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/cherry-pocket-mini-tote-cherry.svg','Cherry','Cherry Pocket Mini Tote in Cherry',0),('/art/cherry-pocket-mini-tote-detail.svg','Cherry','Cherry Pocket Mini Tote, detail',1)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-010-CHERRY',null::text,'Cherry','#8A2332',18)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Wavy Line Silk-Feel Scarf','wavy-line-silk-feel-scarf','Wavy Line Silk-Feel Scarf is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='accessories'),599,449,'DD-011',true,true,false,now() - interval '3 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/wavy-line-silk-feel-scarf-rust.svg','Rust','Wavy Line Silk-Feel Scarf in Rust',0),('/art/wavy-line-silk-feel-scarf-detail.svg','Rust','Wavy Line Silk-Feel Scarf, detail',1),('/art/wavy-line-silk-feel-scarf-cobalt.svg','Cobalt','Wavy Line Silk-Feel Scarf in Cobalt',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-011-RUST',null::text,'Rust','#B0562F',18),('DD-011-COBALT',null::text,'Cobalt','#2E4A8C',13)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Studio Claw Clip','studio-claw-clip','Studio Claw Clip is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='accessories'),299,null,'DD-012',false,false,true,now() - interval '2 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/studio-claw-clip-tortoise.svg','Tortoise','Studio Claw Clip in Tortoise',0),('/art/studio-claw-clip-detail.svg','Tortoise','Studio Claw Clip, detail',1),('/art/studio-claw-clip-pearl.svg','Pearl','Studio Claw Clip in Pearl',2)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-012-TORTOISE',null::text,'Tortoise','#7A4A25',18),('DD-012-PEARL',null::text,'Pearl','#EDE6DA',13)) x(s,z,c,h,q);

with p as (insert into products (name,slug,description,category_id,price,sale_price,sku,is_featured,is_new_arrival,is_bestseller,created_at)
values ('Gold-Tone Chunky Hoops','gold-tone-chunky-hoops','Gold-Tone Chunky Hoops is a sample product used to preview your store. Replace this text with fabric, fit, measurements and care details for the real piece.',(select id from categories where slug='accessories'),499,399,'DD-013',false,true,true,now() - interval '1 hours') returning id),
i as (insert into product_images (product_id,url,color,alt,sort_order) select p.id,x.u,x.c,x.a,x.n from p,(values ('/art/gold-tone-chunky-hoops-gold.svg','Gold','Gold-Tone Chunky Hoops in Gold',0),('/art/gold-tone-chunky-hoops-detail.svg','Gold','Gold-Tone Chunky Hoops, detail',1)) x(u,c,a,n))
insert into product_variants (product_id,sku,size,color,color_hex,stock) select p.id,x.s,x.z,x.c,x.h,x.q from p,(values ('DD-013-GOLD',null::text,'Gold','#C59B4A',18)) x(s,z,c,h,q);


commit;
