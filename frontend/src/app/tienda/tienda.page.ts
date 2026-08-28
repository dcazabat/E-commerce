import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../services/api.service';
import { Producto } from '../models/producto.model';

@Component({
  selector: 'app-tienda',
  templateUrl: './tienda.page.html',
  styleUrls: ['./tienda.page.scss'],
  standalone: false,
})
export class TiendaPage implements OnInit {
  readonly productos = signal<Producto[]>([]);
  readonly categoriaSeleccionada = signal('');
  readonly busqueda = signal('');
  readonly cargando = signal(true);

  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      if (params['categoria']) {
        this.categoriaSeleccionada.set(params['categoria']);
      }
      this.cargarProductos();
    });
  }

  cargarProductos() {
    this.cargando.set(true);
    this.api
      .getProductos({
        categoria: this.categoriaSeleccionada() || undefined,
        busqueda: this.busqueda() || undefined,
      })
      .subscribe({
        next: (prods) => {
          this.productos.set(prods);
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false),
      });
  }

  onBuscar() {
    this.cargarProductos();
  }

  limpiarFiltro() {
    this.categoriaSeleccionada.set('');
    this.busqueda.set('');
    this.cargarProductos();
  }
}