"""Scraper de Ofertix para obtener productos y descargar sus fotos localmente.

Uso:
    python3 scraper.py                 # descarga todo y actualiza MongoDB
    python3 scraper.py --no-db         # solo descarga imágenes + genera JSON
    python3 scraper.py --limit 100     # solo los primeros N productos (prueba)
    python3 scraper.py --imagenes-dir <ruta>   # carpeta de salida de imágenes
"""

import argparse
import json
import os
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests

BASE_API = "https://back.ofertix.co"
API_PRODUCTOS = f"{BASE_API}/producto/getProductos"
API_CATEGORIAS = f"{BASE_API}/datosmaestras/getCategoria"
IMAGES_BASE = f"{BASE_API}/recursos/imagenes"

HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36"}

DEFAULT_IMAGES_DIR = Path(__file__).resolve().parent.parent / "backend" / "imagenes"
OUTPUT_JSON = Path(__file__).resolve().parent / "productos_local.json"
CATEGORIAS_JSON = Path(__file__).resolve().parent / "categorias_local.json"

# Las URLs de la API usan la misma base que IMAGES_BASE; guardamos la ruta relativa.
# Este prefijo se usa al servir desde el backend.
LOCAL_URL_PREFIX = "/imagenes"


def fetch_json(url: str) -> list:
    resp = requests.get(url, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    return resp.json()


def download_image(url: str, dest_dir: Path) -> str | None:
    """Descarga una imagen y devuelve la URL local (relativa al servidor) o None si falla."""
    filename = urllib.parse.urlparse(url).path.split("/")[-1]
    if not filename:
        return None

    dest_path = dest_dir / filename
    if dest_path.exists() and dest_path.stat().st_size > 0:
        return f"{LOCAL_URL_PREFIX}/{filename}"

    try:
        resp = requests.get(url, headers=HEADERS, timeout=60, stream=True)
        resp.raise_for_status()
        with open(dest_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=8192):
                f.write(chunk)
        return f"{LOCAL_URL_PREFIX}/{filename}"
    except Exception as exc:
        print(f"  [x] Error descargando {url}: {exc}", file=sys.stderr)
        return None


def normalize_producto(p: dict, categorias_by_id: dict) -> dict:
    """Convierte un producto crudo de la API de Ofertix al esquema del backend (seed)."""
    cat_id = p.get("codcat")
    categoria = categorias_by_id.get(str(cat_id), {}).get("nombre", "")
    if not categoria:
        categoria = "VARIOS"

    return {
        "codigo": p.get("codpro", ""),
        "nombre": p.get("descripcion", ""),
        "descripcion": p.get("displayproducto") or p.get("descripcion", ""),
        "categoria": categoria,
        "precioNormal": p.get("valornormal"),
        "precio": p.get("valornormal2") or p.get("valornormal"),
        "precioAnterior": p.get("precioancla"),
        "imagen": p.get("imagen", ""),
        "imagenSecundaria": p.get("imagen2"),
        "stock": int(p.get("cantidad") or 0),
        "destacado": False,
        "fecha": p.get("fecha"),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Scraper de Ofertix")
    parser.add_argument("--no-db", action="store_true", help="No actualizar MongoDB")
    parser.add_argument("--limit", type=int, default=0, help="Límite de productos (0 = todos)")
    parser.add_argument("--imagenes-dir", type=Path, default=DEFAULT_IMAGES_DIR)
    parser.add_argument("--threads", type=int, default=12)
    args = parser.parse_args()

    images_dir: Path = args.imagenes_dir
    images_dir.mkdir(parents=True, exist_ok=True)

    print(f"[1/4] Obteniendo categorías...")
    categorias = fetch_json(API_CATEGORIAS)
    print(f"  {len(categorias)} categorías obtenidas")

    print(f"[2/4] Obteniendo productos...")
    productos = fetch_json(API_PRODUCTOS)
    print(f"  {len(productos)} productos obtenidos")

    if args.limit:
        productos = productos[: args.limit]

    # Recolectar URLs únicas de imágenes
    urls = set()
    for p in productos:
        for key in ("imagen", "imagen2"):
            u = p.get(key)
            if u and u.startswith("http"):
                urls.add(u)
    print(f"[3/4] Descargando {len(urls)} imágenes (máx {args.threads} concurrentes)...")

    # Mapa url -> url local
    url_map: dict[str, str | None] = {}
    with ThreadPoolExecutor(max_workers=args.threads) as ex:
        futures = {ex.submit(download_image, u, images_dir): u for u in urls}
        done = 0
        for fut in as_completed(futures):
            u = futures[fut]
            try:
                url_map[u] = fut.result()
            except Exception as exc:
                url_map[u] = None
                print(f"  [x] Error en {u}: {exc}", file=sys.stderr)
            done += 1
            if done % 50 == 0 or done == len(futures):
                ok = sum(1 for v in url_map.values() if v)
                print(f"  {done}/{len(futures)} procesadas, {ok} descargadas")

    ok_count = sum(1 for v in url_map.values() if v)
    print(f"  Imágenes descargadas con éxito: {ok_count}/{len(urls)}")

    # Reescribir URLs de productos
    for p in productos:
        for key in ("imagen", "imagen2"):
            u = p.get(key)
            if u and u.startswith("http"):
                local = url_map.get(u)
                p[key] = local if local else u  # conserva la URL original si falló

    # Guardar JSON (crudo)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(productos, f, ensure_ascii=False, indent=2)

    # Generar versión normalizada (esquema del seed/backend) y guardarla
    categorias_by_id = {str(c["consecutivo"]): c for c in categorias}
    productos_normalizados = [normalize_producto(p, categorias_by_id) for p in productos]
    OUTPUT_NORMALIZADO = Path(__file__).resolve().parent / "productos_normalizados.json"
    with open(OUTPUT_NORMALIZADO, "w", encoding="utf-8") as f:
        json.dump(productos_normalizados, f, ensure_ascii=False, indent=2)

    # Categorías normalizadas (esquema del seed/backend)
    categorias_normalizadas = [
        {"id": str(c["consecutivo"]), "nombre": c["nombre"], "activa": True}
        for c in categorias
    ]
    with open(CATEGORIAS_JSON, "w", encoding="utf-8") as f:
        json.dump(categorias_normalizadas, f, ensure_ascii=False, indent=2)
    print(f"  JSON generados: {OUTPUT_JSON}, {OUTPUT_NORMALIZADO}, {CATEGORIAS_JSON}")

    # Actualizar MongoDB (opcional) con la versión normalizada
    if not args.no_db:
        print("[4/4] Actualizando MongoDB...")
        try:
            from pymongo import MongoClient

            mongo_uri = os.environ.get("MONGO_URI", "mongodb://localhost:27017")
            client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
            db = client["ofertabol"]
            col = db["ofertabol"]

            col.delete_many({"tipo": "producto"})
            docs = []
            for p in productos_normalizados:
                doc = p.copy()
                doc["tipo"] = "producto"
                docs.append(doc)
            if docs:
                col.insert_many(docs)
            print(f"  MongoDB actualizado con {len(docs)} productos")
            client.close()
        except Exception as exc:
            print(f"  [w] No se pudo actualizar MongoDB: {exc}", file=sys.stderr)
            print("  Puedes volver a correr el seed con: cargo run --bin seed")

    print("Scraper finalizado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())