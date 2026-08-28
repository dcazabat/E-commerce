import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'home',
    loadChildren: () => import('./home/home.module').then((m) => m.HomePageModule),
  },
  {
    path: 'tienda',
    loadChildren: () => import('./tienda/tienda.module').then((m) => m.TiendaPageModule),
  },
  {
    path: 'producto-detalle/:codigo',
    loadChildren: () =>
      import('./producto-detalle/producto-detalle.module').then((m) => m.ProductoDetallePageModule),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule],
})
export class AppRoutingModule {}