-- Ejecutar una sola vez en Supabase SQL Editor.
-- La tabla public.productos ya fue creada en el primer paso.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

grant select on public.productos to anon, authenticated;
grant insert, update, delete on public.productos to authenticated;
create unique index if not exists productos_categoria_nombre_key
on public.productos (categoria, nombre);

alter table public.productos enable row level security;
drop policy if exists "Lectura publica de productos activos" on public.productos;
create policy "Lectura publica de productos activos"
on public.productos
for select
to anon, authenticated
using (activo = true);

drop policy if exists "Administrador puede leer todos los productos" on public.productos;
create policy "Administrador puede leer todos los productos"
on public.productos
for select
to authenticated
using ((select public.is_admin()));

drop policy if exists "Administrador puede crear productos" on public.productos;
create policy "Administrador puede crear productos"
on public.productos
for insert
to authenticated
with check ((select public.is_admin()));

drop policy if exists "Administrador puede actualizar productos" on public.productos;
create policy "Administrador puede actualizar productos"
on public.productos
for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Administrador puede eliminar productos" on public.productos;
create policy "Administrador puede eliminar productos"
on public.productos
for delete
to authenticated
using ((select public.is_admin()));

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Lectura publica de fotos de productos" on storage.objects;
create policy "Lectura publica de fotos de productos"
on storage.objects
for select
to public
using (bucket_id = 'product-images');

drop policy if exists "Administrador puede subir fotos de productos" on storage.objects;
create policy "Administrador puede subir fotos de productos"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "Administrador puede actualizar fotos de productos" on storage.objects;
create policy "Administrador puede actualizar fotos de productos"
on storage.objects
for update
to authenticated
using (bucket_id = 'product-images' and (select public.is_admin()))
with check (bucket_id = 'product-images' and (select public.is_admin()));

drop policy if exists "Administrador puede eliminar fotos de productos" on storage.objects;
create policy "Administrador puede eliminar fotos de productos"
on storage.objects
for delete
to authenticated
using (bucket_id = 'product-images' and (select public.is_admin()));
