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
