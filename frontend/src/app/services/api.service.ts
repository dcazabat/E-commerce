import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Categoria, Producto } from '../models/producto.model';
import { environment } from '../../environments/environment';

export const API_URL = environment.apiUrl;

// Base del servidor backend (sin el sufijo /api) para resolver rutas relativas
// como "/imagenes/foo.jpg" a una URL absoluta contra el backend.
const API_BASE = API_URL.replace(/\/api\/?$/, '');

function resolverImagen(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url)) return url;
  if (url.startsWith('/')) return `${API_BASE}${url}`;
  return url;
}

function normalizarProducto(p: Producto): Producto {
  return {
    ...p,
    imagen: resolverImagen(p.imagen) ?? '',
    imagenSecundaria: resolverImagen(p.imagenSecundaria),
  };
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private http = inject(HttpClient);

  getCategorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(`${API_URL}/categorias`);
  }

  getProductos(params?: { categoria?: string; destacados?: boolean; busqueda?: string }): Observable<Producto[]> {
    let httpParams = new HttpParams();
    if (params?.categoria) httpParams = httpParams.set('categoria', params.categoria);
    if (params?.destacados) httpParams = httpParams.set('destacados', 'true');
    if (params?.busqueda) httpParams = httpParams.set('busqueda', params.busqueda);
    return this.http
      .get<Producto[]>(`${API_URL}/productos`, { params: httpParams })
      .pipe(map((productos) => productos.map(normalizarProducto)));
  }

  getProductosDestacados(): Observable<Producto[]> {
    return this.http
      .get<Producto[]>(`${API_URL}/productos/destacados`)
      .pipe(map((productos) => productos.map(normalizarProducto)));
  }

  getProductosPorCategoria(categoria: string): Observable<Producto[]> {
    return this.http
      .get<Producto[]>(`${API_URL}/productos/categoria/${encodeURIComponent(categoria)}`)
      .pipe(map((productos) => productos.map(normalizarProducto)));
  }

  getProducto(codigo: string): Observable<Producto> {
    return this.http
      .get<Producto>(`${API_URL}/productos/${encodeURIComponent(codigo)}`)
      .pipe(map(normalizarProducto));
  }
}