export interface Categoria {
  id: string;
  nombre: string;
  activa?: boolean;
}

export interface Producto {
  codigo: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  precioNormal?: number | null;
  precio?: number | null;
  precioAnterior?: number | null;
  imagen: string;
  imagenSecundaria?: string | null;
  stock: number;
  destacado?: boolean;
  fecha?: string | null;
}

export interface ApiError {
  error: string;
}