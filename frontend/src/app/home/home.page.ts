import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../services/api.service';
import { Producto } from '../models/producto.model';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements OnInit {
  readonly destacados = signal<Producto[]>([]);
  readonly cargando = signal(true);

  private api = inject(ApiService);
  private router = inject(Router);

  ngOnInit() {
    this.cargarDatos();
  }

  cargarDatos() {
    this.cargando.set(true);
    this.api.getProductosDestacados().subscribe({
      next: (prods) => {
        this.destacados.set(prods);
        this.cargando.set(false);
      },
      error: (e) => {
        console.error('[home] error destacados:', e);
        this.cargando.set(false);
      },
    });
  }

  verTienda() {
    this.router.navigate(['/tienda']);
  }
}