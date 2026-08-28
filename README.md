# Ofertabol E-Commerce

Ejemplo de e-commerce con:

- **Backend**: Rust (Axum) + driver oficial de MongoDB
- **Frontend**: Angular 22 + Ionic 9
- **Base de datos**: MongoDB (sin usuario ni contraseña), colección principal `ofertabol`

Los datos (21 categorías y 1048 productos) fueron extraídos de [ofertix.co](https://ofertix.co/#/tienda) con el scraper incluido en este repositorio, y sus fotos se descargan y sirven de forma local.

## Estructura

```
E-commerce/
├── backend/            # API REST en Rust (Axum)
│   ├── src/main.rs     # Servidor + endpoints + imágenes estáticas
│   ├── src/bin/seed.rs # Script para poblar MongoDB
│   ├── seed-data/      # JSON de categorías y productos (muestra)
│   └── imagenes/       # Fotos descargadas por el scraper (~104 MB)
├── scraper/            # Scraper Python de Ofertix
│   ├── scraper.py      # Obtiene productos, descarga fotos, actualiza MongoDB
│   └── requirements.txt
└── frontend/           # App Angular + Ionic
    └── src/app/        # Páginas, servicios y modelos
```

## Requisitos

- Rust (cargo)
- Node.js + npm
- MongoDB corriendo en `localhost:27017` (sin auth)

## Puesta en marcha

### 1. Backend

```bash
cd backend
# Ajustar si MongoDB está en otra IP:
#   echo "MONGO_URI=mongodb://IP:27017" > .env

# Poblar la base de datos (colección "ofertabol")
cargo run --bin seed

# Levantar la API en http://localhost:8080
cargo run --bin ofertabol-api
```

### 2. Frontend

```bash
cd frontend
npm install

# Servidor de desarrollo en http://localhost:4200
npm start
```

> La URL de la API se configura en `src/environments/environment.ts`
> (`apiUrl`). Por defecto apunta a `http://localhost:8080/api`. El backend
> tiene CORS habilitado para cualquier origen.

### 3. Scraper (opcional)

Descarga todos los productos de Ofertix y sus fotos de forma local:

```bash
cd scraper
pip install -r requirements.txt

# Descarga todas las imágenes (~1948) y actualiza MongoDB
python3 scraper.py

# Opciones:
#   --no-db         # no actualizar MongoDB
#   --limit 100     # solo los primeros N productos
#   --threads 8     # concurrencia de descarga (por defecto 12)
```

El scraper guarda:

- **Imágenes** en `backend/imagenes/` (servidas por el backend en `/imagenes`)
- **JSON** con los datos crudos (`productos_local.json`) y normalizados (`productos_normalizados.json`)
- **MongoDB** actualizado con los 1048 productos apuntando a las rutas locales

## Endpoints de la API

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/health` | Estado del servidor |
| GET | `/api/categorias` | Lista de categorías |
| GET | `/api/categorias/:id` | Categoría por id |
| GET | `/api/productos` | Productos (con filtros) |
| GET | `/api/productos/:codigo` | Producto por código |
| GET | `/api/productos/categoria/:categoria` | Productos por categoría |
| GET | `/api/productos/destacados` | Productos destacados |

### Filtros de `/api/productos`

- `?categoria=HOGAR` — filtra por categoría
- `?destacados=true` — solo destacados
- `?busqueda=licuadora` — búsqueda por texto

## Base de datos

Base de datos: `ofertabol`
Colección principal: `ofertabol`

Cada documento tiene un campo `tipo` que lo clasifica:

- `tipo: "categoria"` → `{ id, nombre, activa }`
- `tipo: "producto"` → `{ codigo, nombre, descripcion, categoria, precio, ... }`

Ambos tipos conviven en la misma colección, como se solicitó.

## Funcionalidades del frontend

- **Inicio**: banner de ofertas y productos destacados.
- **Tienda**: grid de productos (5 por fila) con búsqueda por texto.
- **Detalle**: imagen, precio (con descuento %), disponibilidad y botón de agregar al carrito.
- **Sidebar** (siempre visible en desktop): Inicio, Tienda y las categorías.