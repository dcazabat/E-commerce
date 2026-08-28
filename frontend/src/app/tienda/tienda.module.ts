import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonButtons,
  IonMenuButton,
  IonTitle,
  IonContent,
  IonSearchbar,
  IonSpinner,
  IonIcon,
  IonButton,
  IonGrid,
  IonRow,
  IonCol,
} from '@ionic/angular';

import { TiendaPageRoutingModule } from './tienda-routing.module';

import { TiendaPage } from './tienda.page';
import { ProductCardComponent } from '../product-card/product-card.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    TiendaPageRoutingModule,
    ProductCardComponent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonTitle,
    IonContent,
    IonSearchbar,
    IonSpinner,
    IonIcon,
    IonButton,
    IonGrid,
    IonRow,
    IonCol,
  ],
  declarations: [TiendaPage],
})
export class TiendaPageModule {}