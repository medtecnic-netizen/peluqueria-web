-- Ejecutar en Supabase > SQL Editor DESPUÉS del SQL inicial.
-- Permisos de Storage: lectura pública, escritura solo para administradores autenticados.
-- Nota: los buckets ya deben existir y ser públicos.

create policy "Lectura publica de imagenes peluqueria"
on storage.objects
for select
to anon, authenticated
using (bucket_id in ('portada','productos','servicios'));

create policy "Admin puede subir imagenes peluqueria"
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('portada','productos','servicios')
  and (select public.es_admin())
);

create policy "Admin puede actualizar imagenes peluqueria"
on storage.objects
for update
to authenticated
using (
  bucket_id in ('portada','productos','servicios')
  and (select public.es_admin())
)
with check (
  bucket_id in ('portada','productos','servicios')
  and (select public.es_admin())
);

create policy "Admin puede borrar imagenes peluqueria"
on storage.objects
for delete
to authenticated
using (
  bucket_id in ('portada','productos','servicios')
  and (select public.es_admin())
);

-- Permite que el administrador elimine productos.
create policy "Admin puede eliminar productos"
on public.productos
for delete
to authenticated
using ((select public.es_admin()));

-- Los administradores pueden eliminar citas si fuera necesario.
create policy "Admin puede eliminar citas"
on public.citas
for delete
to authenticated
using ((select public.es_admin()));
