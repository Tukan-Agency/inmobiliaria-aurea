# Markenses Compras y Ventas

Sitio de compra y venta con enfasis inmobiliario para casas, terrenos, apartamentos, vehiculos, muebles y otros articulos. Incluye un frontend React/Vite y un CMS Strapi para administrar publicaciones, precios, disponibilidad, caracteristicas y galerias.

## Funcionalidades

- Catalogo adaptable a escritorio y movil
- Categorias, busqueda y filtro por precio
- Ficha individual con galeria y datos generales para cada publicacion
- Consulta por WhatsApp con la propiedad y el precio precargados
- Ficha PDF descargable con identidad Markenses, galeria y enlaces a WhatsApp
- Animaciones de entrada y desplazamiento suave
- Panel de administracion Strapi
- Nueve publicaciones iniciales creadas y publicadas desde Strapi

## Estructura

```text
inmobiliaria-aurea/
|-- frontend/   React 19 + Vite
`-- backend/    Strapi 5 + SQLite
```

## Inicio local

Requiere Node.js 22 y npm.

1. Inicia Strapi:

```bash
cd backend
npm install
npm run develop
```

2. Abre `http://localhost:1337/admin`, crea el primer administrador y agrega propiedades en **Content Manager > Propiedad**.

3. En otra terminal inicia el frontend:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

4. Abre `http://localhost:5173`.

## Variables del frontend

```env
VITE_STRAPI_URL=http://localhost:1337
VITE_WHATSAPP_NUMBER=50258998797
```

`VITE_WHATSAPP_NUMBER` debe escribirse con codigo de pais, sin `+`, espacios ni guiones. Los permisos publicos de lectura para propiedades se configuran automaticamente al iniciar Strapi.

## Gestion de propiedades

Desde Strapi se administran:

- Titulo, URL y descripcion
- Categoria y disponibilidad
- Precio y switch para mostrarlo u ocultarlo
- Superficie en m2, ano, kilometraje y condicion
- Recamaras, banos y estacionamientos
- Ubicacion y direccion
- Caracteristicas rapidas con input de chips
- Galeria de imagenes
- Propiedad destacada

En **Caracteristicas rapidas**, escribe un texto y presiona `Enter`. Cada valor aparece como un chip que puede eliminarse con la `x`; ya no es necesario escribir JSON.

Las entradas deben publicarse desde Strapi para aparecer en la API. En una base de datos vacia, Strapi crea una sola vez las nueve publicaciones iniciales de casas, terrenos, vehiculos y muebles; no vuelve a sembrarlas ni sobrescribe cambios cuando ya existe contenido.

### Caracteristicas dinamicas con Iconify

En cada **Publicacion** utiliza el campo repetible **Caracteristicas con icono**. Cada elemento tiene:

- `label`: nombre visible, por ejemplo `Superficie`, `Kilometraje` o `Material`
- `value`: valor visible, por ejemplo `460 m2`, `38,500 km` o `Madera de roble`
- `icon`: identificador copiado desde [Iconify](https://icon-sets.iconify.design/), por ejemplo `solar:bed-outline`

Puedes agregar tantos elementos como necesites y ordenarlos desde Strapi. El sitio y la ficha PDF utilizan esa misma lista. Ejemplos recomendados:

```text
solar:ruler-cross-pen-outline  Superficie
solar:bed-outline              Recamaras
solar:bath-outline             Banos
solar:garage-outline           Estacionamientos
solar:calendar-outline         Modelo del vehiculo
solar:speedometer-low-outline  Kilometraje
solar:shield-check-outline     Condicion
solar:sofa-2-outline           Piezas de un mueble
solar:layers-outline           Material
```

## Marca y SEO desde Strapi

En el panel abre **Content Manager > Configuracion del sitio**. Este apartado unico permite cambiar sin editar codigo:

- Nombre comercial, eslogan y ubicacion
- Numero de WhatsApp con codigo de pais
- Logo del navbar y footer
- Favicon del navegador
- Titulo y descripcion SEO general
- Palabras clave separadas por comas
- URL publica o dominio canonico
- Imagen para compartir en redes sociales
- Codigo de verificacion de Google Search Console
- Permiso para indexar o desactivar temporalmente la indexacion

Guarda y pulsa **Publish** para que los cambios lleguen al sitio. Si no existe una configuracion publicada, el frontend utiliza la identidad Markenses incluida en el proyecto.

Las fichas generan automaticamente su titulo, descripcion e imagen para buscadores y redes sociales usando la informacion de cada publicacion. Para posicionamiento real tambien se debe registrar el dominio en Google Search Console, enviar un sitemap y publicar contenido original de forma constante.

## Popup publicitario

En **Content Manager > Popup publicitario** se puede configurar y publicar un anuncio emergente:

- Activar o desactivar completamente
- Titulo, texto, imagen, texto del boton y enlace
- Posicion centrada o en la parte inferior
- Demora antes de aparecer
- Frecuencia: siempre, una vez por sesion o una vez al dia
- Permitir o impedir que el usuario lo cierre
- Colores de fondo, texto y acento

El popup tiene un tamano contenido y se adapta automaticamente a escritorio y movil. Guarda y pulsa **Publish** para mostrarlo en el sitio.

## Produccion

Produccion se publica **solo** con Docker + GitHub Actions: cada `git push` a `main` construye las imagenes y las despliega al servidor. **Nunca** se edita produccion directamente.

Lee el proceso reglamentario completo (seguridad, configuracion del servidor, migracion de datos y respaldos) en **[DEPLOY.md](DEPLOY.md)**.
