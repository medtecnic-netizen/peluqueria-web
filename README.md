# Peluquería Abdelhadi

Web estática para GitHub Pages conectada a Supabase.

## Archivos
- `index.html`: página pública y formulario de solicitud de cita.
- `admin.html`: panel privado de administración.
- `app.js`, `admin.js`: conexión con Supabase.
- `styles.css`, `admin.css`: diseño negro y dorado.
- `supabase-setup.sql`: políticas de seguridad y configuración adicional.

## 1. Configurar la clave pública
En `app.js` y `admin.js`, sustituye `PEGA_AQUI_TU_PUBLISHABLE_KEY` por la Publishable key del proyecto Supabase. Nunca uses la clave `service_role` en el navegador.

## 2. Ejecutar SQL adicional
En Supabase > SQL Editor, ejecuta `supabase-setup.sql`. Este script configura permisos de Storage y permite el alta inicial segura del administrador mediante una inserción manual desde SQL.

## 3. Crear el usuario administrador
En Supabase > Authentication > Users, crea un usuario con tu correo y contraseña. Copia su UUID. En SQL Editor ejecuta:
```sql
insert into public.administradores (id, nombre)
values ('PEGA-AQUI-EL-UUID', 'Administrador');
```
No compartas la contraseña.

## 4. Publicar con GitHub Pages
En GitHub > repositorio `peluqueria-web` > Settings > Pages:
- Build and deployment: Deploy from a branch
- Branch: `main`
- Folder: `/ (root)`
- Save

La web estará disponible en `https://medtecnic-netizen.github.io/peluqueria-web/`.

## Importante
El formulario crea solicitudes pendientes, no confirma automáticamente la cita. Antes de anunciar la web al público, configura y prueba horarios, prevención de reservas duplicadas, avisos de privacidad y protección anti-spam. Los buckets de imágenes son públicos para lectura; las políticas de escritura se limitan a usuarios administradores.
