-- Database behaviour tests. Any failed assertion aborts with an error.
\set ON_ERROR_STOP on
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;
create function pg_temp.fails(q text, expect text, label text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if sqlerrm ilike '%' || expect || '%' then raise notice 'PASS: %', label; return; end if;
    raise exception 'FAIL: % (wrong error: %)', label, sqlerrm;
  end;
  raise exception 'FAIL: % (no error)', label;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','alice@example.test'),
 ('00000000-0000-0000-0000-00000000000b','bella@example.test'),
 ('00000000-0000-0000-0000-0000000000ad','admin@example.test');
insert into user_roles values ('00000000-0000-0000-0000-0000000000ad','admin');
select pg_temp.ok((select count(*) from profiles) = 3, 'signup trigger creates profiles');
select pg_temp.ok((select count(*) from products) = 13 and (select count(*) from product_listing) = 13, 'seed data loads');

create function pg_temp.payload(v uuid, qty int, k uuid default gen_random_uuid(), phone text default '9000000001', usr text default '', method text default 'whatsapp_upi')
returns jsonb language sql as $$
 select jsonb_build_object('idempotency_key',k,'user_id',usr,'payment_method',method,
  'customer',jsonb_build_object('full_name','Test Buyer','phone',phone),
  'address',jsonb_build_object('line1','12 Test Street','city','Mumbai','state','Maharashtra','pincode','400001'),
  'items',jsonb_build_array(jsonb_build_object('variant_id',v,'quantity',qty))) $$;

select id as v, stock as s from product_variants where sku='DD-001-IVORY-M' \gset

-- Order creation
select place_order(pg_temp.payload(:'v', 2, '11111111-1111-1111-1111-111111111111', '9000000001', '00000000-0000-0000-0000-00000000000a')) as r \gset
select pg_temp.ok((select status='pending_confirmation' and payment_status='unpaid' and subtotal=2998 and discount=600 and shipping=0 and total=2398 from orders), 'order priced on server, pending + unpaid, free shipping');
select pg_temp.ok((select stock from product_variants where id=:'v') = :s - 2, 'stock reserved');
select pg_temp.ok((select count(*) from order_items)=1 and (select count(*) from inventory_movements where reason='order_reserved')=1, 'items and movement stored');
select place_order(pg_temp.payload(:'v', 2, '11111111-1111-1111-1111-111111111111')) as r2 \gset
select pg_temp.ok((:'r2'::jsonb->>'duplicate')::boolean and (select count(*) from orders)=1 and (select stock from product_variants where id=:'v') = :s - 2, 'retry with same key does not duplicate');
select pg_temp.fails(format('select place_order(pg_temp.payload(%L, 10))', (select id from product_variants where sku='DD-001-IVORY-XL')), 'OUT_OF_STOCK', 'oversell rejected');
select pg_temp.fails(format('select place_order(pg_temp.payload(%L, 11))', :'v'), 'BAD_QUANTITY', 'quantity limit');
select pg_temp.fails(format('select place_order(pg_temp.payload(%L, 1) || ''{"payment_method":"cod"}'')', :'v'), 'COD_DISABLED', 'COD blocked by default');
select pg_temp.fails(format('select place_order(pg_temp.payload(%L, 1) || ''{"expected_total":1}'')', :'v'), 'PRICE_CHANGED', 'stale total rejected');
select pg_temp.ok((select stock from product_variants where id=:'v') = :s - 2, 'failed orders leave stock untouched');
select place_order(pg_temp.payload((select id from product_variants where sku='DD-012-PEARL'), 1, gen_random_uuid(), '9000000002'));
select pg_temp.ok(exists(select 1 from orders where phone='9000000002' and shipping=79 and total=378), 'shipping charged below threshold');

-- Status and payment rules
select id as o from orders where phone='9000000001' \gset
\set admin '00000000-0000-0000-0000-0000000000ad'
select pg_temp.fails(format('select set_order_status(%L,''delivered'',%L)', :'o', :'admin'), 'BAD_TRANSITION', 'cannot skip statuses');
select set_order_status(:'o','confirmed',:'admin');
select set_order_status(:'o','processing',:'admin');
select pg_temp.fails(format('select set_order_status(%L,''shipped'',%L)', :'o', :'admin'), 'UNPAID', 'prepaid cannot ship unpaid');
select pg_temp.ok((select payment_status from orders where id=:'o')='unpaid', 'confirmation never marks paid');
select set_payment_status(:'o','paid',:'admin','UPI','TESTREF');
select pg_temp.ok((admin_dashboard_stats()->>'verified_revenue')::numeric = 2398, 'revenue counts verified payments only');
select set_order_status(:'o','shipped',:'admin');
select set_order_status(:'o','delivered',:'admin');
select pg_temp.ok((admin_dashboard_stats()->>'completed_orders')::int = 1, 'completed count');
select pg_temp.fails(format('select set_order_status(%L,''cancelled'',%L)', :'o', :'admin'), 'BAD_TRANSITION', 'delivered is final');

-- Cancellation restocks exactly once
select id as o2 from orders where phone='9000000002' \gset
select set_order_status(:'o2','cancelled',:'admin');
select release_order_stock(:'o2');
select pg_temp.ok((select stock from product_variants where sku='DD-012-PEARL')=13, 'cancel restocks once');
select pg_temp.fails(format('select set_payment_status(%L,''paid'',%L)', :'o2', :'admin'), 'CANCELLED', 'cancelled cannot be paid');

-- Reservation expiry and pending cap
select place_order(pg_temp.payload(:'v', 1, gen_random_uuid(), '9000000003'));
update orders set reservation_expires_at = now() - interval '1 minute' where phone='9000000003';
select release_expired_orders() as released \gset
select pg_temp.ok(:released = 1 and (select stock from product_variants where id=:'v') = :s - 2, 'expired reservation released');
select place_order(pg_temp.payload(:'v', 1, gen_random_uuid(), '9000000004')) from generate_series(1,3);
select pg_temp.fails(format('select place_order(pg_temp.payload(%L,1,gen_random_uuid(),''9000000004''))', :'v'), 'TOO_MANY_PENDING', 'pending order cap');

-- Cart merge
select upsert_cart_items('00000000-0000-0000-0000-00000000000a', jsonb_build_array(jsonb_build_object('variant_id',:'v','quantity',2)),'merge');
select upsert_cart_items('00000000-0000-0000-0000-00000000000a', jsonb_build_array(jsonb_build_object('variant_id',:'v','quantity',2)),'merge');
select pg_temp.ok((select quantity from cart_items)=2, 'repeated merge does not inflate cart');
select upsert_cart_items('00000000-0000-0000-0000-00000000000a', jsonb_build_array(jsonb_build_object('variant_id',:'v','quantity',99)),'set');
select pg_temp.ok((select quantity from cart_items) = least(10,(select stock from product_variants where id=:'v')), 'cart capped by stock');

-- Product save: stock delta, variant removal, ordered products archived
select jsonb_build_object('id',p.id,'name',p.name,'slug',p.slug,'description',p.description,'category_id',p.category_id,'price',p.price,'sale_price',p.sale_price,'sku',p.sku,
 'is_active',true,'is_featured',false,'is_new_arrival',false,'is_bestseller',false,
 'variants',jsonb_build_array(jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'color',v.color,'color_hex',v.color_hex,'stock',20,'original_stock',15,'is_active',true),
   jsonb_build_object('sku','DD-001-NEW','size','M','color','Teal','stock',3)),'images','[{"url":"/art/x.svg"}]'::jsonb) as prod
 from products p join product_variants v on v.product_id=p.id and v.id=:'v' where p.sku='DD-001' \gset
select stock as before from product_variants where id=:'v' \gset
select save_product(:'prod'::jsonb, :'admin');
select pg_temp.ok((select stock from product_variants where id=:'v') = :before + 5, 'admin stock edit applied as delta');
select pg_temp.ok((select count(*) from product_variants pv join products p on p.id=pv.product_id where p.sku='DD-001' and pv.is_active)=2, 'variants replaced');
select delete_product((select id from products where sku='DD-001')) as d1 \gset
select delete_product((select id from products where sku='DD-009')) as d2 \gset
select pg_temp.ok(:'d1'='archived', 'ordered product archived');
select pg_temp.ok(:'d2'='deleted', 'unordered product deleted');
select pg_temp.ok((select count(*) from order_items where product_name='The Margin Oversized Shirt')>0, 'order history preserved');

-- Row Level Security: anonymous
set role anon;
select pg_temp.ok((select count(*) from products)=11, 'anon sees active catalogue only');
select pg_temp.fails('select * from orders', 'permission denied', 'anon cannot read orders');
select pg_temp.fails('select * from newsletter_subscribers', 'permission denied', 'anon cannot read subscribers');
select pg_temp.fails('update products set price=1', 'permission denied', 'anon cannot edit prices');
select pg_temp.fails('select place_order(''{}'')', 'permission denied', 'anon cannot call place_order directly');
reset role;
-- Row Level Security: customers
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.ok((select count(id) from orders)=1, 'customer sees own order');
insert into addresses (user_id,full_name,phone,line1,city,state,pincode) values (auth.uid(),'Alice','9000000001','1 Road Name','Mumbai','Maharashtra','400001');
select pg_temp.fails('select access_token from orders', 'permission denied', 'guest access token hidden');
select pg_temp.fails('update orders set payment_status=''paid''', 'permission denied', 'customer cannot mark paid');
select pg_temp.fails('insert into user_roles values (auth.uid(),''admin'')', 'permission denied', 'customer cannot self-promote');
select pg_temp.fails('select set_payment_status(gen_random_uuid(),''paid'',null)', 'permission denied', 'customer cannot call payment function');
update products set price = 1;
select pg_temp.ok(not exists(select 1 from products where price=1), 'customer price update affects nothing');
select pg_temp.ok((select count(*) from payment_records)=0 and (select count(*) from order_notes)=0, 'customer cannot see internal records');
select pg_temp.ok((select count(*) from profiles)=1, 'customer sees own profile only');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.ok((select count(id) from orders)=0 and (select count(*) from order_items)=0 and (select count(*) from addresses)=0 and (select count(*) from cart_items)=0, 'other customer sees nothing');
select pg_temp.fails('insert into addresses (user_id,full_name,phone,line1,city,state,pincode) values (''00000000-0000-0000-0000-00000000000a'',''Eve'',''9000000001'',''1 Road Name'',''Mumbai'',''Maharashtra'',''400001'')', 'row-level security', 'cannot write for another user');
-- Admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select pg_temp.ok((select count(id) from orders)>1 and (select count(*) from payment_records)>0, 'admin reads all');
update products set price = price where sku='DD-002';
select pg_temp.fails('update orders set payment_status=''paid''', 'permission denied', 'even admin browser cannot bypass server functions');
reset role;
\echo ALL DATABASE TESTS PASSED
