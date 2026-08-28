import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../services/api.service';
import { Producto } from '../models/producto.model';

@Component({
  selector: 'app-producto-detalle',
  templateUrl: './producto-detalle.page.html',
  styleUrls: ['./producto-detalle.page.scss'],
  standalone: false,
})
export class ProductoDetallePage implements OnInit {
  readonly producto = signal<Producto | undefined>(undefined);
  readonly cargando = signal(true);
  readonly error = signal(false);

  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  ngOnInit() {
    const codigo = this.route.snapshot.paramMap.get('codigo');
    if (codigo) {
      this.cargarProducto(codigo);
    } else {
      this.error.set(true);
      this.cargando.set(false);
    }
  }

  cargarProducto(codigo: string) {
    this.cargando.set(true);
    this.error.set(false);
    this.api.getProducto(codigo).subscribe({
      next: (prod) => {
        this.producto.set(prod);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  get descuentoPorcentaje(): number {
    const actual = this.producto()?.precio || this.producto()?.precioNormal;
    const anterior = this.producto()?.precioAnterior;
    if (!actual || !anterior || anterior <= 0) return 0;
    return Math.round(((anterior - actual) / anterior) * 100);
  }

  agregarAlCarrito() {
    // En un e-commerce real se agregaría al carrito
    console.log('Agregar al carrito:', this.producto()?.codigo);
  }
}