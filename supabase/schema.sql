-- =====================================================================
-- CanlıRaf — veritabanı şeması
-- Supabase SQL Editor'de tek seferde çalıştırılır. Tekrar çalıştırılabilir:
-- her şeyi silip baştan kurar (BÜTÜN VERİ SİLİNİR, sonra `npm run seed`).
--
-- Güvenlik özeti
--   * anon rolü SADECE okuyabilir: products (aktif), stock, branches,
--     wholesalers (belirli kolonlar), public_catalog ve public_wholesalers.
--   * staff, orders, order_items, order_branch_tasks, stock_movements:
--     anon/authenticated için hiçbir yetki ve politika yok.
--   * Bütün yazmalar Next.js sunucu route'larından service_role ile yapılır.
--   * Fonksiyonlar security definer; EXECUTE sadece service_role'de.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Temizlik
-- ---------------------------------------------------------------------
drop view if exists public_catalog;
drop view if exists public_wholesalers;

drop table if exists stock_movements cascade;
drop table if exists order_branch_tasks cascade;
drop table if exists order_items cascade;
drop table if exists orders cascade;
drop table if exists stock cascade;
drop table if exists products cascade;
drop table if exists staff cascade;
drop table if exists branches cascade;
drop table if exists wholesalers cascade;

drop function if exists set_stock_status cascade;
drop function if exists report_not_on_shelf cascade;
drop function if exists suggest_branch cascade;
drop function if exists create_order_request cascade;
drop function if exists confirm_order cascade;
drop function if exists start_branch_task cascade;
drop function if exists pick_item cascade;
drop function if exists complete_branch_task cascade;
drop function if exists reassign_item cascade;
drop function if exists mark_item_unavailable cascade;
drop function if exists deliver_order cascade;
drop function if exists refresh_order_status cascade;
drop function if exists prune_empty_task cascade;
drop function if exists generate_public_code cascade;

drop type if exists stock_status cascade;
drop type if exists order_status cascade;
drop type if exists item_status cascade;
drop type if exists task_status cascade;
drop type if exists movement_reason cascade;

-- ---------------------------------------------------------------------
-- 1. Enum'lar
-- ---------------------------------------------------------------------
create type stock_status as enum ('var', 'az', 'yok');
create type order_status as enum ('talep', 'onaylandi', 'hazirlaniyor', 'hazir', 'teslim', 'iptal');
create type item_status as enum ('bekliyor', 'toplandi', 'temin_edilemez');
create type task_status as enum ('bekliyor', 'hazirlaniyor', 'hazir');
create type movement_reason as enum (
  'manuel', 'toplama', 'tukendi_bildirimi', 'rafta_bulunamadi',
  'kontrol_tamam', 'ice_aktarma', 'yeniden_atama'
);

-- ---------------------------------------------------------------------
-- 2. Tablolar
-- ---------------------------------------------------------------------
create table wholesalers (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  slug              text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  whatsapp_phone    text,
  -- iban / iban_holder: sadece onay sonrası WhatsApp mesajında kullanılır, anon'a AÇILMAZ.
  iban              text,
  iban_holder       text,
  default_branch_id uuid,
  drive_folder_id   text,                         -- Faz 3
  fresh_hours       int not null default 1  check (fresh_hours > 0),
  warn_hours        int not null default 24 check (warn_hours >= fresh_hours),
  stale_hours       int not null default 72 check (stale_hours >= warn_hours),
  created_at        timestamptz not null default now()
);

create table branches (
  id            uuid primary key default gen_random_uuid(),
  wholesaler_id uuid not null references wholesalers(id) on delete cascade,
  name          text not null,
  short_name    text not null,
  sort_order    int not null default 0
);

alter table wholesalers
  add constraint wholesalers_default_branch_fk
  foreign key (default_branch_id) references branches(id) on delete set null;

create table staff (
  id            uuid primary key default gen_random_uuid(),
  wholesaler_id uuid not null references wholesalers(id) on delete cascade,
  branch_id     uuid not null references branches(id) on delete cascade,
  display_name  text not null
);

create table products (
  id              uuid primary key default gen_random_uuid(),
  wholesaler_id   uuid not null references wholesalers(id) on delete cascade,
  code            text not null,
  name            text not null,
  category        text not null default 'Diğer',
  price_per_dozen numeric(10, 2) check (price_per_dozen >= 0),
  image_url       text,
  source          text not null default 'seed' check (source in ('drive', 'upload', 'seed')),
  drive_file_id   text,
  drive_md5       text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  unique (wholesaler_id, code),
  unique (wholesaler_id, drive_file_id)
);

create table stock (
  product_id      uuid not null references products(id) on delete cascade,
  branch_id       uuid not null references branches(id) on delete cascade,
  status          stock_status not null default 'var',
  quantity_dozen  int check (quantity_dozen >= 0),   -- İSTEĞE BAĞLI; null = bilinmiyor
  location_code   text,                              -- İSTEĞE BAĞLI; örn. "A-03-2"
  needs_check     boolean not null default false,    -- "rafta bulamadım" işareti
  updated_at      timestamptz not null default now(),
  updated_by_name text,
  primary key (product_id, branch_id)
);

create table orders (
  id             uuid primary key default gen_random_uuid(),
  wholesaler_id  uuid not null references wholesalers(id) on delete cascade,
  public_code    text not null unique,
  customer_name  text not null,
  customer_phone text not null,
  note           text,
  status         order_status not null default 'talep',
  created_at     timestamptz not null default now(),
  confirmed_at   timestamptz,
  ready_at       timestamptz,
  delivered_at   timestamptz
);

create table order_items (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references orders(id) on delete cascade,
  product_id          uuid not null references products(id),
  quantity_dozen      int not null check (quantity_dozen > 0),
  suggested_branch_id uuid references branches(id) on delete set null,
  assigned_branch_id  uuid references branches(id) on delete set null,
  status              item_status not null default 'bekliyor',
  note                text,
  picked_at           timestamptz,
  picked_by_name      text
);

create table order_branch_tasks (
  order_id   uuid not null references orders(id) on delete cascade,
  branch_id  uuid not null references branches(id) on delete cascade,
  status     task_status not null default 'bekliyor',
  started_at timestamptz,
  ready_at   timestamptz,
  primary key (order_id, branch_id)
);

create table stock_movements (
  id            bigint generated always as identity primary key,
  product_id    uuid not null references products(id) on delete cascade,
  branch_id     uuid not null references branches(id) on delete cascade,
  prev_status   stock_status,
  new_status    stock_status,
  prev_quantity int,
  new_quantity  int,
  reason        movement_reason not null,
  actor_name    text,
  order_id      uuid references orders(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. İndeksler
-- ---------------------------------------------------------------------
create index stock_branch_idx              on stock (branch_id);
create index order_items_order_idx         on order_items (order_id);
create index order_items_assigned_idx      on order_items (assigned_branch_id);
create index stock_movements_product_idx   on stock_movements (product_id, created_at desc);
create index stock_movements_created_idx   on stock_movements (created_at desc);
create index orders_wholesaler_created_idx on orders (wholesaler_id, created_at desc);
create index products_wholesaler_idx       on products (wholesaler_id) where is_active;
create index branches_wholesaler_idx       on branches (wholesaler_id, sort_order);

-- ---------------------------------------------------------------------
-- 4. Görünümler (security_invoker: okuyanın yetkileriyle çalışır)
-- ---------------------------------------------------------------------

-- Müşteri kataloğu. Müşteri bilgisi, raf adresi ve çalışan adı YOK.
create view public_catalog with (security_invoker = true) as
select
  p.id,
  p.wholesaler_id,
  w.slug as wholesaler_slug,
  p.code,
  p.name,
  p.category,
  p.price_per_dozen,
  p.image_url,
  p.created_at,
  coalesce(
    jsonb_agg(
      jsonb_build_object(
        'branch_id',      b.id,
        'short_name',     b.short_name,
        'status',         s.status,
        'quantity_dozen', s.quantity_dozen,
        'updated_at',     s.updated_at
      ) order by b.sort_order
    ) filter (where s.branch_id is not null),
    '[]'::jsonb
  ) as branches,
  (case
     when bool_or(s.status = 'var') then 'var'
     when bool_or(s.status = 'az')  then 'az'
     else 'yok'
   end)::stock_status as overall_status,
  max(s.updated_at) filter (where s.status in ('var', 'az')) as last_updated_at
from products p
join wholesalers w on w.id = p.wholesaler_id
left join stock s on s.product_id = p.id
left join branches b on b.id = s.branch_id
where p.is_active
group by p.id, w.slug;

-- Toptancının herkese açık bilgileri (IBAN YOK).
create view public_wholesalers with (security_invoker = true) as
select id, name, slug, whatsapp_phone, default_branch_id, fresh_hours, warn_hours, stale_hours
from wholesalers;

-- ---------------------------------------------------------------------
-- 5. Yardımcı fonksiyonlar (dahili)
-- ---------------------------------------------------------------------

-- 6 karakterlik, karışmayan harf/rakamlardan sipariş kodu (0/O, 1/I/L yok).
create function generate_public_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from orders where public_code = code);
  end loop;
  return code;
end;
$$;

-- Bir şubeye atanmış (temin edilemez olmayan) kalem kalmadıysa o şubenin görevini siler.
create function prune_empty_task(p_order uuid, p_branch uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from order_branch_tasks t
  where t.order_id = p_order
    and t.branch_id = p_branch
    and not exists (
      select 1 from order_items i
      where i.order_id = p_order
        and i.assigned_branch_id = p_branch
        and i.status <> 'temin_edilemez'
    );
$$;

-- Siparişin genel durumunu şube görevlerinden türetir.
-- Sipariş ancak BÜTÜN şube görevleri 'hazir' olunca 'hazir' olur.
create function refresh_order_status(p_order uuid)
returns order_status
language plpgsql
security definer
set search_path = public
as $$
declare
  cur order_status;
  total int;
  ready int;
  started int;
  next_status order_status;
begin
  select status into cur from orders where id = p_order for update;
  if cur is null then
    raise exception 'siparis_bulunamadi';
  end if;
  if cur in ('talep', 'teslim', 'iptal') then
    return cur;
  end if;

  select count(*),
         count(*) filter (where status = 'hazir'),
         count(*) filter (where status in ('hazirlaniyor', 'hazir'))
    into total, ready, started
  from order_branch_tasks where order_id = p_order;

  next_status := case
    when total = 0       then 'iptal'          -- toplanacak hiçbir kalem kalmadı
    when ready = total   then 'hazir'
    when started > 0     then 'hazirlaniyor'
    else 'onaylandi'
  end;

  update orders
     set status   = next_status,
         ready_at = case when next_status = 'hazir' then coalesce(ready_at, now()) else null end
   where id = p_order;

  return next_status;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. İş fonksiyonları (sadece service_role çalıştırır)
-- ---------------------------------------------------------------------

-- a) Stok durumunu değiştirir ve hareket kaydı yazar.
--    p_location: null = raf adresine dokunma, '' = raf adresini sil, diğer = yeni adres.
create function set_stock_status(
  p_product  uuid,
  p_branch   uuid,
  p_status   stock_status,
  p_quantity int,
  p_actor    text,
  p_reason   movement_reason,
  p_order    uuid default null,
  p_location text default null
)
returns stock
language plpgsql
security definer
set search_path = public
as $$
declare
  prev stock;
  result stock;
begin
  if not exists (
    select 1 from products p join branches b on b.wholesaler_id = p.wholesaler_id
    where p.id = p_product and b.id = p_branch
  ) then
    raise exception 'urun_veya_sube_gecersiz';
  end if;
  if p_quantity is not null and p_quantity < 0 then
    raise exception 'miktar_gecersiz';
  end if;

  select * into prev from stock where product_id = p_product and branch_id = p_branch for update;

  insert into stock as s (product_id, branch_id, status, quantity_dozen, location_code,
                          needs_check, updated_at, updated_by_name)
  values (p_product, p_branch, p_status, p_quantity, nullif(p_location, ''),
          false, now(), p_actor)
  on conflict (product_id, branch_id) do update
     set status          = excluded.status,
         quantity_dozen  = excluded.quantity_dozen,
         location_code   = case when p_location is null then s.location_code
                                else nullif(p_location, '') end,
         needs_check     = false,
         updated_at      = now(),
         updated_by_name = p_actor
  returning * into result;

  insert into stock_movements (product_id, branch_id, prev_status, new_status,
                               prev_quantity, new_quantity, reason, actor_name, order_id)
  values (p_product, p_branch, prev.status, result.status,
          prev.quantity_dozen, result.quantity_dozen, p_reason, p_actor, p_order);

  return result;
end;
$$;

-- b) "Rafta bulamadım": stok durumu DEĞİŞMEZ, sadece kontrol işareti açılır.
create function report_not_on_shelf(
  p_product uuid,
  p_branch  uuid,
  p_actor   text,
  p_order   uuid default null
)
returns stock
language plpgsql
security definer
set search_path = public
as $$
declare
  result stock;
begin
  update stock
     set needs_check = true
   where product_id = p_product and branch_id = p_branch
  returning * into result;

  if result.product_id is null then
    raise exception 'stok_kaydi_yok';
  end if;

  insert into stock_movements (product_id, branch_id, prev_status, new_status,
                               prev_quantity, new_quantity, reason, actor_name, order_id)
  values (p_product, p_branch, result.status, result.status,
          result.quantity_dozen, result.quantity_dozen, 'rafta_bulunamadi', p_actor, p_order);

  return result;
end;
$$;

-- c) Bir kalem için şube önerir. Sıra (küçük olan önce):
--    1 varsayılan şube 'var' + taze + miktar yeterli/bilinmiyor
--    2 başka şube, aynı koşullar
--    3 'var' ama bayat (ya da bilinen miktar yetersiz)
--    4 'az'
--    needs_check = true olan şube bir alt sıraya düşer. Hiçbiri yoksa null.
create function suggest_branch(p_product uuid, p_qty int, p_wholesaler uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.branch_id
  from stock s
  join branches b on b.id = s.branch_id and b.wholesaler_id = p_wholesaler
  join wholesalers w on w.id = p_wholesaler
  where s.product_id = p_product
    and s.status in ('var', 'az')
  order by
    (case
       when s.status = 'var'
        and s.updated_at > now() - make_interval(hours => w.stale_hours)
        and (s.quantity_dozen is null or s.quantity_dozen >= p_qty)
       then case when s.branch_id = w.default_branch_id then 1 else 2 end
       when s.status = 'var' then 3
       else 4
     end) + (case when s.needs_check then 1 else 0 end),
    s.needs_check,          -- eşitlikte kontrol bekleyen şube sona
    b.sort_order,
    s.updated_at desc
  limit 1;
$$;

-- d) Müşteri talebi oluşturur. p_items: [{"product_id": "...", "quantity_dozen": 2}, ...]
--    Aynı ürün birden fazla gelirse miktarlar toplanır.
create function create_order_request(
  p_slug  text,
  p_name  text,
  p_phone text,
  p_note  text,
  p_items jsonb
)
returns table (order_id uuid, public_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  w_id uuid;
  new_id uuid;
  new_code text;
  bad_count int;
  item_count int;
begin
  select id into w_id from wholesalers where slug = p_slug;
  if w_id is null then
    raise exception 'katalog_bulunamadi';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'liste_bos';
  end if;

  create temp table _req on commit drop as
  select (e->>'product_id')::uuid as product_id,
         sum((e->>'quantity_dozen')::int)::int as qty
  from jsonb_array_elements(p_items) e
  group by 1;

  select count(*) into item_count from _req;
  if item_count > 100 then
    raise exception 'liste_cok_uzun';
  end if;

  select count(*) into bad_count
  from _req r
  left join products p on p.id = r.product_id and p.wholesaler_id = w_id and p.is_active
  where p.id is null or r.qty is null or r.qty <= 0 or r.qty > 500;
  if bad_count > 0 then
    raise exception 'gecersiz_kalem';
  end if;

  new_code := generate_public_code();
  insert into orders (wholesaler_id, public_code, customer_name, customer_phone, note)
  values (w_id, new_code, p_name, p_phone, nullif(trim(p_note), ''))
  returning id into new_id;

  insert into order_items (order_id, product_id, quantity_dozen, suggested_branch_id)
  select new_id, r.product_id, r.qty, suggest_branch(r.product_id, r.qty, w_id)
  from _req r;

  drop table _req;

  order_id := new_id;
  public_code := new_code;
  return next;
end;
$$;

-- e) Toptancı onayı. p_items: [{"item_id": "...", "assigned_branch_id": "..." | null, "unavailable": bool}]
--    Listede olmayan kalemler önerilen şubeye atanır; önerisi olmayanlar 'temin_edilemez' olur.
--    Hiçbir kalem atanamazsa sipariş 'iptal' olur.
create function confirm_order(p_order uuid, p_items jsonb default '[]'::jsonb)
returns order_status
language plpgsql
security definer
set search_path = public
as $$
declare
  o orders;
  bad_count int;
begin
  select * into o from orders where id = p_order for update;
  if o.id is null then
    raise exception 'siparis_bulunamadi';
  end if;
  if o.status <> 'talep' then
    raise exception 'siparis_zaten_onaylandi';
  end if;

  create temp table _dec on commit drop as
  select (e->>'item_id')::uuid as item_id,
         nullif(e->>'assigned_branch_id', '')::uuid as branch_id,
         coalesce((e->>'unavailable')::boolean, false) as unavailable
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) e;

  -- Kalemler bu siparişe, şubeler bu toptancıya ait olmalı.
  select count(*) into bad_count
  from _dec d
  left join order_items i on i.id = d.item_id and i.order_id = p_order
  left join branches b on b.id = d.branch_id and b.wholesaler_id = o.wholesaler_id
  where i.id is null or (d.branch_id is not null and b.id is null);
  if bad_count > 0 then
    raise exception 'gecersiz_onay';
  end if;

  update order_items i
     set assigned_branch_id = case
           when d.unavailable then null
           else coalesce(d.branch_id, i.suggested_branch_id)
         end
    from (select i2.id, d2.branch_id, coalesce(d2.unavailable, false) as unavailable
          from order_items i2 left join _dec d2 on d2.item_id = i2.id
          where i2.order_id = p_order) d
   where i.id = d.id;

  update order_items
     set status = case when assigned_branch_id is null then 'temin_edilemez' else 'bekliyor' end::item_status
   where order_id = p_order;

  insert into order_branch_tasks (order_id, branch_id)
  select distinct p_order, assigned_branch_id
  from order_items
  where order_id = p_order and assigned_branch_id is not null
  on conflict do nothing;

  update orders set status = 'onaylandi', confirmed_at = now() where id = p_order;

  drop table _dec;
  return refresh_order_status(p_order);
end;
$$;

-- Çalışan toplama ekranını açınca: görev 'hazirlaniyor', sipariş 'hazirlaniyor'.
create function start_branch_task(p_order uuid, p_branch uuid)
returns task_status
language plpgsql
security definer
set search_path = public
as $$
declare
  result task_status;
begin
  update order_branch_tasks
     set status = 'hazirlaniyor', started_at = coalesce(started_at, now())
   where order_id = p_order and branch_id = p_branch and status = 'bekliyor';

  select status into result from order_branch_tasks where order_id = p_order and branch_id = p_branch;
  if result is null then
    raise exception 'gorev_bulunamadi';
  end if;

  perform refresh_order_status(p_order);
  return result;
end;
$$;

-- "Aldım": kalem toplandı. Ürünün o şubede olduğu doğrulandığı için stok tazelenir
-- (stok bilgisi normal işin yan ürünü olarak güncellenir).
create function pick_item(p_item uuid, p_branch uuid, p_actor text)
returns order_items
language plpgsql
security definer
set search_path = public
as $$
declare
  it order_items;
  prev stock;
  next_qty int;
  next_status stock_status;
begin
  select * into it from order_items where id = p_item for update;
  if it.id is null or it.assigned_branch_id is distinct from p_branch then
    raise exception 'kalem_bu_subede_degil';
  end if;
  if it.status = 'temin_edilemez' then
    raise exception 'kalem_temin_edilemez';
  end if;
  if it.status = 'toplandi' then
    return it;
  end if;

  update order_items
     set status = 'toplandi', picked_at = now(), picked_by_name = p_actor
   where id = p_item
  returning * into it;

  select * into prev from stock where product_id = it.product_id and branch_id = p_branch for update;
  if prev.product_id is not null then
    -- Miktar biliniyorsa düş; sıfıra inerse 'yok'. Rafta bulunduysa 'yok' durumu 'az'a çıkar.
    next_qty := case when prev.quantity_dozen is null then null
                     else greatest(prev.quantity_dozen - it.quantity_dozen, 0) end;
    next_status := case
      when next_qty = 0 then 'yok'
      when prev.status = 'yok' then 'az'
      else prev.status
    end;

    update stock
       set status = next_status, quantity_dozen = next_qty, needs_check = false,
           updated_at = now(), updated_by_name = p_actor
     where product_id = it.product_id and branch_id = p_branch;

    insert into stock_movements (product_id, branch_id, prev_status, new_status,
                                 prev_quantity, new_quantity, reason, actor_name, order_id)
    values (it.product_id, p_branch, prev.status, next_status,
            prev.quantity_dozen, next_qty, 'toplama', p_actor, it.order_id);
  end if;

  return it;
end;
$$;

-- f) Şubenin kısmı hazır. Bütün görevler hazırsa sipariş 'hazir' olur.
create function complete_branch_task(p_order uuid, p_branch uuid)
returns order_status
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from order_branch_tasks where order_id = p_order and branch_id = p_branch) then
    raise exception 'gorev_bulunamadi';
  end if;

  if exists (
    select 1 from order_items
    where order_id = p_order and assigned_branch_id = p_branch and status = 'bekliyor'
  ) then
    raise exception 'toplanmamis_kalem_var';
  end if;

  update order_branch_tasks
     set status = 'hazir',
         started_at = coalesce(started_at, now()),
         ready_at = now()
   where order_id = p_order and branch_id = p_branch;

  return refresh_order_status(p_order);
end;
$$;

-- g) Kalemi başka şubeye aktarır (ör. "Mahmutpaşa'dan karşıla").
--    Stok değişmez; bilgi amaçlı 'yeniden_atama' hareketi yazılır.
create function reassign_item(p_item uuid, p_new_branch uuid, p_actor text)
returns order_items
language plpgsql
security definer
set search_path = public
as $$
declare
  it order_items;
  old_branch uuid;
  w_id uuid;
  cur stock;
begin
  select i.* into it from order_items i where i.id = p_item for update;
  if it.id is null then
    raise exception 'kalem_bulunamadi';
  end if;

  select o.wholesaler_id into w_id from orders o where o.id = it.order_id;
  if not exists (select 1 from branches where id = p_new_branch and wholesaler_id = w_id) then
    raise exception 'sube_gecersiz';
  end if;

  old_branch := it.assigned_branch_id;

  update order_items
     set assigned_branch_id = p_new_branch, status = 'bekliyor',
         picked_at = null, picked_by_name = null
   where id = p_item
  returning * into it;

  -- Yeni şubede görev yoksa oluştur; varsa ve bitmişse yeniden aç.
  insert into order_branch_tasks (order_id, branch_id)
  values (it.order_id, p_new_branch)
  on conflict (order_id, branch_id) do update
     set status = case when order_branch_tasks.status = 'hazir' then 'hazirlaniyor'::task_status
                       else order_branch_tasks.status end,
         ready_at = null;

  if old_branch is not null and old_branch <> p_new_branch then
    perform prune_empty_task(it.order_id, old_branch);
  end if;

  select * into cur from stock where product_id = it.product_id and branch_id = p_new_branch;
  insert into stock_movements (product_id, branch_id, prev_status, new_status,
                               prev_quantity, new_quantity, reason, actor_name, order_id)
  values (it.product_id, p_new_branch, cur.status, cur.status,
          cur.quantity_dozen, cur.quantity_dozen, 'yeniden_atama', p_actor, it.order_id);

  perform refresh_order_status(it.order_id);
  return it;
end;
$$;

-- Onaydan sonra bir kalemi "Temin edilemez" yapar (ör. tükendi, başka şubede de yok).
create function mark_item_unavailable(p_item uuid)
returns order_items
language plpgsql
security definer
set search_path = public
as $$
declare
  it order_items;
begin
  update order_items set status = 'temin_edilemez'
   where id = p_item
  returning * into it;
  if it.id is null then
    raise exception 'kalem_bulunamadi';
  end if;

  if it.assigned_branch_id is not null then
    perform prune_empty_task(it.order_id, it.assigned_branch_id);
  end if;
  perform refresh_order_status(it.order_id);
  return it;
end;
$$;

-- Sipariş müşteriye teslim edildi. Sadece 'hazir' siparişte çalışır.
create function deliver_order(p_order uuid)
returns order_status
language plpgsql
security definer
set search_path = public
as $$
declare
  cur order_status;
begin
  select status into cur from orders where id = p_order for update;
  if cur is null then
    raise exception 'siparis_bulunamadi';
  end if;
  if cur <> 'hazir' then
    raise exception 'siparis_hazir_degil';
  end if;
  update orders set status = 'teslim', delivered_at = now() where id = p_order;
  return 'teslim';
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Yetkiler ve RLS
-- ---------------------------------------------------------------------

-- Supabase varsayılan olarak yeni tablolara anon/authenticated için geniş yetki verir.
-- Önce hepsini geri alıyoruz, sonra sadece gerekenleri açıyoruz.
revoke all on wholesalers, branches, staff, products, stock, orders, order_items,
              order_branch_tasks, stock_movements, public_catalog, public_wholesalers
  from anon, authenticated;

grant all on wholesalers, branches, staff, products, stock, orders, order_items,
             order_branch_tasks, stock_movements, public_catalog, public_wholesalers
  to service_role;
grant usage on sequence stock_movements_id_seq to service_role;

-- anon: sadece katalog verisini okur.
grant select on products, stock, branches, public_catalog, public_wholesalers to anon;
-- wholesalers: kolon bazında. iban, iban_holder, drive_folder_id OKUNAMAZ.
grant select (id, name, slug, whatsapp_phone, default_branch_id, fresh_hours, warn_hours, stale_hours)
  on wholesalers to anon;

alter table wholesalers        enable row level security;
alter table branches           enable row level security;
alter table staff              enable row level security;
alter table products           enable row level security;
alter table stock              enable row level security;
alter table orders             enable row level security;
alter table order_items        enable row level security;
alter table order_branch_tasks enable row level security;
alter table stock_movements    enable row level security;

create policy "anon aktif urunleri okur" on products for select to anon using (is_active);
create policy "anon stok okur"           on stock    for select to anon using (true);
create policy "anon subeleri okur"       on branches for select to anon using (true);
create policy "anon toptanci okur"       on wholesalers for select to anon using (true);
-- staff, orders, order_items, order_branch_tasks, stock_movements: politika YOK.
-- service_role RLS'i zaten aşar.

-- Fonksiyonlar: PUBLIC'in varsayılan EXECUTE yetkisi dahil hepsini kaldır.
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'generate_public_code()',
    'prune_empty_task(uuid, uuid)',
    'refresh_order_status(uuid)',
    'set_stock_status(uuid, uuid, stock_status, int, text, movement_reason, uuid, text)',
    'report_not_on_shelf(uuid, uuid, text, uuid)',
    'suggest_branch(uuid, int, uuid)',
    'create_order_request(text, text, text, text, jsonb)',
    'confirm_order(uuid, jsonb)',
    'start_branch_task(uuid, uuid)',
    'pick_item(uuid, uuid, text)',
    'complete_branch_task(uuid, uuid)',
    'reassign_item(uuid, uuid, text)',
    'mark_item_unavailable(uuid)',
    'deliver_order(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Realtime: SADECE stock tablosu
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table stock;
  end if;
end;
$$;

commit;

-- ---------------------------------------------------------------------
-- 9. Güvenlik testi (elle çalıştırın)
-- ---------------------------------------------------------------------
-- set role anon;
-- select count(*) from orders;            -- HATA beklenir: permission denied for table orders
-- select iban from wholesalers;           -- HATA beklenir: permission denied for table wholesalers
-- select count(*) from public_catalog;    -- çalışmalı
-- select set_stock_status(null, null, 'yok', null, 'x', 'manuel');  -- HATA: permission denied for function
-- reset role;
