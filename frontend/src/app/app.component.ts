import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  cart,
  checkmarkCircle,
  closeCircle,
  home,
  menu,
  pricetag,
  pricetags,
  sadOutline,
  search,
  storefront,
} from 'ionicons/icons';
import { ApiService } from './services/api.service';
import { Categoria } from './models/producto.model';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnInit {
  readonly categorias = signal<Categoria[]>([]);

  private api = inject(ApiService);
  private router = inject(Router);

  constructor() {
    addIcons({
      alertCircleOutline,
      cart,
      checkmarkCircle,
      closeCircle,
      home,
      menu,
      pricetag,
      pricetags,
      sadOutline,
      search,
      storefront,
    });
  }

  ngOnInit() {
    this.api.getCategorias().subscribe((cats) => {
      this.categorias.set(cats);
    });
  }

  irAInicio() {
    this.router.navigate(['/home']);
  }

  irATienda() {
    this.router.navigate(['/tienda']);
  }

  irACategoria(nombre: string) {
    this.router.navigate(['/tienda'], { queryParams: { categoria: nombre } });
  }
}