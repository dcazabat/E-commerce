use mongodb::{bson::doc, bson::Document, Client};
use serde_json::Value;
use std::error::Error;
use std::path::Path;

const DB_NAME: &str = "ofertabol";
const COLLECTION_NAME: &str = "ofertabol";

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    dotenvy::dotenv().ok();

    let mongo_uri = std::env::var("MONGO_URI").unwrap_or_else(|_| "mongodb://localhost:27017".to_string());
    let client = Client::with_uri_str(&mongo_uri).await?;
    let db = client.database(DB_NAME);
    let collection = db.collection::<Document>(COLLECTION_NAME);

    let seed_dir = std::env::var("SEED_DIR").unwrap_or_else(|_| "seed-data".to_string());

    // Limpiar la colección para un seed reproducible
    collection.delete_many(doc! {}).await?;

    // Insertar categorías
    let cats_path = Path::new(&seed_dir).join("categorias.json");
    let cats: Value = serde_json::from_str(&std::fs::read_to_string(&cats_path)?)?;
    if let Value::Array(items) = cats {
        let docs: Vec<Document> = items
            .iter()
            .filter_map(|v| {
                let mut doc = mongodb::bson::to_document(v).ok()?;
                doc.insert("tipo", "categoria");
                Some(doc)
            })
            .collect();
        if !docs.is_empty() {
            let res = collection.insert_many(docs).await?;
            println!("Categorías insertadas: {}", res.inserted_ids.len());
        }
    }

    // Insertar productos
    let prods_path = Path::new(&seed_dir).join("productos.json");
    let prods: Value = serde_json::from_str(&std::fs::read_to_string(&prods_path)?)?;
    if let Value::Array(items) = prods {
        let docs: Vec<Document> = items
            .iter()
            .filter_map(|v| {
                let mut doc = mongodb::bson::to_document(v).ok()?;
                doc.insert("tipo", "producto");
                Some(doc)
            })
            .collect();
        if !docs.is_empty() {
            let res = collection.insert_many(docs).await?;
            println!("Productos insertados: {}", res.inserted_ids.len());
        }
    }

    println!(
        "Seed completado. DB: {}, colección: {}",
        DB_NAME, COLLECTION_NAME
    );
    Ok(())
}