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
