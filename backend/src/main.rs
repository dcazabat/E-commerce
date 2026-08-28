use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    routing::get,
    Json, Router,
};
use mongodb::{bson::doc, options::IndexOptions, Client, IndexModel};
use serde::{Deserialize, Serialize};
use futures::TryStreamExt;
use std::sync::Arc;

const DB_NAME: &str = "ofertabol";
const COLLECTION_NAME: &str = "ofertabol";

#[derive(Clone)]
struct AppState {
    db: mongodb::Database,
}

#[derive(Debug, Serialize, Deserialize)]
struct Categoria {
    id: String,
    nombre: String,
    activa: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize)]
struct Producto {
    codigo: String,
    nombre: String,
    descripcion: String,
    categoria: String,
    #[serde(rename = "precioNormal")]
    precio_normal: Option<f64>,
    precio: Option<f64>,
    #[serde(rename = "precioAnterior")]
    precio_anterior: Option<f64>,
    imagen: String,
    #[serde(rename = "imagenSecundaria")]
    imagen_secundaria: Option<String>,
    stock: i32,
    destacado: Option<bool>,
    fecha: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ProductoQuery {
    categoria: Option<String>,
    destacados: Option<bool>,
    busqueda: Option<String>,
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "ofertabol_api=info,tower_http=info".into()),
        )
        .init();

    dotenvy::dotenv().ok();

    let mongo_uri = std::env::var("MONGO_URI")
        .unwrap_or_else(|_| "mongodb://localhost:27017".to_string());

    let client = Client::with_uri_str(&mongo_uri)
        .await
        .expect("No se pudo conectar a MongoDB");

    let db = client.database(DB_NAME);

    db.create_collection(COLLECTION_NAME)
        .await
        .unwrap_or_else(|_| {
            // Si ya existe, obtenerla de vuelta
            let _ = ();
            // no-op
        });
    let collection = db.collection::<Producto>(COLLECTION_NAME);

    // Índices para consultas frecuentes
    let cat_index = IndexModel::builder()
        .keys(doc! { "tipo": 1, "categoria": 1 })
        .options(IndexOptions::builder().name("idx_tipo_categoria".to_string()).build())
        .build();
    let destacado_index = IndexModel::builder()
        .keys(doc! { "tipo": 1, "destacado": 1 })
        .options(IndexOptions::builder().name("idx_tipo_destacado".to_string()).build())
        .build();
    collection
        .create_indexes(vec![cat_index, destacado_index])
        .await
        .ok();

    let state = Arc::new(AppState { db: db.clone() });

    // Servir imágenes locales descargadas por el scraper
    let imagenes_dir = std::env::var("IMAGENES_DIR")
        .unwrap_or_else(|_| "imagenes".to_string());
    let serve_imagenes = tower_http::services::ServeDir::new(&imagenes_dir);

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/categorias", get(get_categorias))
        .route("/api/categorias/:id", get(get_categoria))
        .route("/api/productos", get(get_productos))
        .route("/api/productos/:codigo", get(get_producto))
        .route("/api/productos/categoria/:categoria", get(get_productos_por_categoria))
        .route("/api/productos/destacados", get(get_productos_destacados))
        .nest_service("/imagenes", serve_imagenes)
        .layer(
            tower_http::cors::CorsLayer::new()
                .allow_origin(tower_http::cors::Any)
                .allow_methods(tower_http::cors::Any)
                .allow_headers(tower_http::cors::Any),
        )
        .with_state(state);

    let addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".to_string());
    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .expect("No se pudo bindear el puerto");
    tracing::info!("Servidor ofertabol-api escuchando en http://{}", addr);

    axum::serve(listener, app).await.expect("Error en el servidor");
}

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "db": DB_NAME,
        "coleccion": COLLECTION_NAME,
    }))
}

async fn get_categorias(State(state): State<Arc<AppState>>) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let col = state.db.collection::<Categoria>(COLLECTION_NAME);

    // obtener solo las que tienen campo nombre y activa != false
    let filter = doc! { "tipo": "categoria", "nombre": { "$exists": true }, "activa": { "$ne": false } };
    let mut cursor = col
        .find(filter)
        .await
        .map_err(|e| internal_err(&e.to_string()))?;

    let mut categorias = Vec::new();
    while let Some(doc) = cursor.try_next().await.map_err(|e| internal_err(&e.to_string()))? {
        categorias.push(doc);
    }

    Ok(Json(serde_json::to_value(categorias).map_err(|e| internal_err(&e.to_string()))?))
}

async fn get_categoria(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let col = state.db.collection::<Categoria>(COLLECTION_NAME);
    match col.find_one(doc! { "id": &id }).await {
        Ok(Some(cat)) => Ok(Json(serde_json::to_value(cat).map_err(|e| internal_err(&e.to_string()))?)),
        Ok(None) => Err((StatusCode::NOT_FOUND, Json(serde_json::json!({ "error": "Categoría no encontrada" })))),
        Err(e) => Err(internal_err(&e.to_string())),
    }
}

async fn get_productos(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ProductoQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let col = state.db.collection::<Producto>(COLLECTION_NAME);

    let mut filter = doc! { "tipo": "producto" };
    if let Some(cat) = q.categoria {
        filter.insert("categoria", cat);
    }
    if let Some(dest) = q.destacados {
        if dest {
            filter.insert("destacado", true);
        }
    }
    if let Some(busqueda) = q.busqueda {
        if !busqueda.trim().is_empty() {
            filter.insert(
                "nombre",
                doc! { "$regex": format!("(?i){}", busqueda), "$options": "i" },
            );
        }
    }

    let mut cursor = col
        .find(filter)
        .limit(200)
        .await
        .map_err(|e| internal_err(&e.to_string()))?;

    let mut productos = Vec::new();
    while let Some(doc) = cursor.try_next().await.map_err(|e| internal_err(&e.to_string()))? {
        productos.push(doc);
    }

    Ok(Json(serde_json::to_value(productos).map_err(|e| internal_err(&e.to_string()))?))
}

async fn get_producto(
    State(state): State<Arc<AppState>>,
    Path(codigo): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let col = state.db.collection::<Producto>(COLLECTION_NAME);
    match col.find_one(doc! { "tipo": "producto", "codigo": &codigo }).await {
        Ok(Some(p)) => Ok(Json(serde_json::to_value(p).map_err(|e| internal_err(&e.to_string()))?)),
        Ok(None) => Err((StatusCode::NOT_FOUND, Json(serde_json::json!({ "error": "Producto no encontrado" })))),
        Err(e) => Err(internal_err(&e.to_string())),
    }
}

async fn get_productos_por_categoria(
    State(state): State<Arc<AppState>>,
    Path(categoria): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let col = state.db.collection::<Producto>(COLLECTION_NAME);
    let mut cursor = col
        .find(doc! { "tipo": "producto", "categoria": &categoria })
        .await
        .map_err(|e| internal_err(&e.to_string()))?;

    let mut productos = Vec::new();
    while let Some(doc) = cursor.try_next().await.map_err(|e| internal_err(&e.to_string()))? {
        productos.push(doc);
    }

    Ok(Json(serde_json::to_value(productos).map_err(|e| internal_err(&e.to_string()))?))
}

async fn get_productos_destacados(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let col = state.db.collection::<Producto>(COLLECTION_NAME);
    let mut cursor = col
        .find(doc! { "tipo": "producto", "destacado": true })
        .limit(20)
        .await
        .map_err(|e| internal_err(&e.to_string()))?;

    let mut productos = Vec::new();
    while let Some(doc) = cursor.try_next().await.map_err(|e| internal_err(&e.to_string()))? {
        productos.push(doc);
    }

    Ok(Json(serde_json::to_value(productos).map_err(|e| internal_err(&e.to_string()))?))
}

fn internal_err(msg: &str) -> (StatusCode, Json<serde_json::Value>) {
    (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({ "error": msg })))
}