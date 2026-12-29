import { Routes } from '@angular/router';
import { adminGuard, authGuard, loginGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [loginGuard],
    loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'venta' },
      {
        path: 'venta',
        title: 'Venta',
        loadComponent: () => import('./pages/venta.component').then((m) => m.VentaComponent),
      },
      {
        path: 'ventas',
        title: 'Historial de ventas',
        loadComponent: () => import('./pages/ventas-historial.component').then((m) => m.VentasHistorialComponent),
      },
      {
        path: 'productos',
        title: 'Productos',
        loadComponent: () => import('./pages/productos.component').then((m) => m.ProductosComponent),
      },
      {
        path: 'codigos',
        title: 'Códigos de barras',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/codigos.component').then((m) => m.CodigosComponent),
      },
      {
        path: 'proveedores',
        title: 'Proveedores',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/proveedores.component').then((m) => m.ProveedoresComponent),
      },
      {
        path: 'compras',
        title: 'Compras',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/compras.component').then((m) => m.ComprasComponent),
      },      
      {
        path: 'reportes',
        title: 'Reportes',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/reportes.component').then((m) => m.ReportesComponent),
      },
      {
        path: 'usuarios',
        title: 'Vendedores',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/usuarios.component').then((m) => m.UsuariosComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
