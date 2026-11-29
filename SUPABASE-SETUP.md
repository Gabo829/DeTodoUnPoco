# Configuracion de Supabase

## 1. Configurar el cliente

En `JS/supabase-config.js`, pega el Project URL y la Publishable key de este proyecto:

```js
window.SUPABASE_CONFIG = {
  url: "https://TU_PROJECT_REF.supabase.co",
  publishableKey: "sb_publishable_TU_CLAVE_PUBLICA"
};
```

La Publishable key se usa en el navegador; nunca pongas aquí una Secret key o `service_role` key. La protección de escritura depende de RLS y de las políticas de `supabase/admin-security.sql`.

## 2. Importar el catálogo inicial

Desde una terminal nueva en la carpeta del proyecto, ejecuta:

```powershell
node tools/exportar-catalogo-sql.cjs
```

El generador crea `supabase/catalog-seed.sql` con los 101 productos con precio del catálogo actual. El stock inicial es cero. Los servicios y el video de demostración se conservan en el sitio y no se importan como productos.

Abre el SQL generado, copia su contenido en Supabase SQL Editor y pulsa Run. El archivo usa `ON CONFLICT`; si lo vuelves a ejecutar, actualiza precio e imagen, pero conserva el stock que hayas cambiado.

## 3. Activar permisos seguros

En Supabase SQL Editor, abre y ejecuta `supabase/admin-security.sql`. El script mantiene la lectura pública de productos activos, permite escribir solo a administradores y crea el bucket público `product-images` con carga restringida.

## 4. Crear tu cuenta administradora

En el dashboard de Supabase abre **Authentication > Users > Add user**. Crea tu usuario con tu correo y una contraseña nueva. No habilites registros públicos en la tienda.

Luego ejecuta esta consulta en SQL Editor, reemplazando el correo por el que registraste:

```sql
insert into public.admin_users (user_id)
select id
from auth.users
where email = 'TU_CORREO_DE_ADMIN'
on conflict (user_id) do nothing;
```

## 5. Abrir el panel

Publica el sitio en un hosting HTTPS y abre `admin.html`. Inicia sesión con el usuario creado en Supabase. Desde el panel puedes crear, editar, ocultar y eliminar productos, ajustar precio/stock y subir imágenes.

El panel no puede usarse desde el celular hasta que el sitio esté publicado en una URL accesible por HTTPS. En local puedes probarlo desde VS Code con Live Server.
