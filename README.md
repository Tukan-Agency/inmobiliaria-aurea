# Markenses Compras y Ventas

Sitio de compra y venta con enfasis inmobiliario para casas, terrenos, apartamentos, vehiculos, muebles y otros articulos. Incluye un frontend React/Vite y un CMS Strapi para administrar publicaciones, precios, disponibilidad, caracteristicas y galerias.

## Funcionalidades

- Catalogo adaptable a escritorio y movil
- Categorias, busqueda y filtro por precio
- Ficha individual con galeria y datos generales para cada publicacion
- Consulta por WhatsApp con la propiedad y el precio precargados
- Animaciones de entrada y desplazamiento suave
- Panel de administracion Strapi
- Contenido demo automatico mientras Strapi no tiene publicaciones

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
- Precio, superficie en m2, ano, kilometraje y condicion
- Recamaras, banos y estacionamientos
- Ubicacion y direccion
- Caracteristicas en formato JSON
- Galeria de imagenes
- Propiedad destacada

Ejemplo para el campo `amenities`:

```json
["Alberca", "Jardin privado", "Seguridad 24/7"]
```

Las entradas deben publicarse desde Strapi para aparecer en la API.

## Produccion

```bash
npm run build
```

Configura `VITE_STRAPI_URL` con la URL publica del backend antes de compilar el frontend. Para produccion se recomienda cambiar SQLite por PostgreSQL y usar almacenamiento persistente o un proveedor externo para las imagenes.
