import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonTitle,
  IonContent,
  IonSpinner,
  IonIcon,
  IonBadge,
  IonChip,
  IonLabel,
  IonButton,
} from '@ionic/angular';

import { ProductoDetallePageRoutingModule } from './producto-detalle-routing.module';

import { ProductoDetallePage } from './producto-detalle.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ProductoDetallePageRoutingModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonSpinner,
    IonIcon,
    IonBadge,
    IonChip,
    IonLabel,
    IonButton,
  ],
  declarations: [ProductoDetallePage],
})
export class ProductoDetallePageModule {}