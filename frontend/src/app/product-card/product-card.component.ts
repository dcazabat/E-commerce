import { Component, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { IonCard, IonBadge, IonCardContent } from '@ionic/angular';
import { Producto } from '../models/producto.model';

@Component({
  selector: 'app-product-card',
  templateUrl: './product-card.component.html',
  styleUrls: ['./product-card.component.scss'],
  standalone: true,
  imports: [CommonModule, IonCard, IonBadge, IonCardContent],
})
export class ProductCardComponent {
  @Input() producto!: Producto;

  private router = inject(Router);

  get descuentoPorcentaje(): number {
    const actual = this.producto.precio || this.producto.precioNormal;
    const anterior = this.producto.precioAnterior;
    if (!actual || !anterior || anterior <= 0) return 0;
    return Math.round(((anterior - actual) / anterior) * 100);
  }

  verDetalle() {
    this.router.navigate(['/producto-detalle', this.producto.codigo]);
  }
}