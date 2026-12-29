import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AlertasService } from '../core/alertas.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { cantidad, mensajeError } from '../core/util';

interface ItemMenu {
  ruta: string;
  icono: string;
  texto: string;
  soloAdmin: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  template: `
    <div class="app" [class.menu-abierto]="menuAbierto()">
      <aside class="sidebar no-print">
        <div class="marca">🛒 <span>Punto de Venta</span></div>
        <nav>
          @for (m of menu; track m.ruta) {
            @if (!m.soloAdmin || auth.esAdmin()) {
              <a [routerLink]="m.ruta" routerLinkActive="activo" (click)="menuAbierto.set(false)">
                <span class="icono">{{ m.icono }}</span>{{ m.texto }}
              </a>
            }
          }
        </nav>
        <div class="sidebar-pie">
          <div class="usuario-info">
            <strong>{{ auth.usuario()?.nombreCompleto }}</strong>
            <small>{{ auth.usuario()?.rol === 'ADMIN' ? 'Administrador' : 'Vendedor' }}</small>
          </div>
          <button class="btn btn-sm btn-bloque" (click)="modalPassword.set(true)">🔑 Cambiar contraseña</button>
          <button class="btn btn-sm btn-bloque" (click)="salir()">⏻ Salir</button>
        </div>
      </aside>
      <div class="sidebar-velo no-print" (click)="menuAbierto.set(false)"></div>

      <div class="contenido">
        <header class="topbar no-print">
          <button class="btn-icono solo-movil" (click)="menuAbierto.set(!menuAbierto())" aria-label="Menú">☰</button>
          <span class="topbar-usuario">{{ auth.usuario()?.nombreCompleto }}</span>
          <span class="espaciador"></span>
          <div class="campana-wrap">
            <button class="btn-icono campana" (click)="panelAlertas.set(!panelAlertas())" title="Productos por agotarse">
              🔔
              @if (alertas.total() > 0) {
                <span class="campana-badge">{{ alertas.total() }}</span>
              }
            </button>
            @if (panelAlertas()) {
              <div class="panel-alertas">
                <div class="panel-alertas-titulo">Productos por agotarse</div>
                @for (p of alertas.productos(); track p.id) {
                  <div class="panel-alertas-item">
                    <span>{{ p.nombre }}</span>
                    <span class="badge" [class.badge-rojo]="p.stock <= 0" [class.badge-ambar]="p.stock > 0">
                      {{ cant(p.stock, p.unidadMedida) }} / mín {{ cant(p.stockMinimo, p.unidadMedida) }}
                    </span>
                  </div>
                } @empty {
                  <div class="texto-suave panel-alertas-item">Sin alertas. Todo en orden ✅</div>
                }
                @if (auth.esAdmin() && alertas.total() > 0) {
                  <a class="panel-alertas-link" routerLink="/reportes" [queryParams]="{ tab: 'agotarse' }" (click)="panelAlertas.set(false)">
                    Ver reporte completo →
                  </a>
                }
              </div>
            }
          </div>
        </header>

        <main class="pagina">
          <router-outlet />
        </main>
      </div>
    </div>

    @if (modalPassword()) {
      <div class="modal-fondo" (click)="modalPassword.set(false)">
        <form class="modal modal-sm" (click)="$event.stopPropagation()" (ngSubmit)="guardarPassword()">
          <div class="modal-titulo">
            <h3>Cambiar mi contraseña</h3>
            <button type="button" class="btn-icono" (click)="modalPassword.set(false)">✕</button>
          </div>
          <label class="campo">
            <span>Nueva contraseña (mín. 6)</span>
            <input class="input" type="password" name="p1" [(ngModel)]="pass1" minlength="6" required />
          </label>
          <label class="campo">
            <span>Confirmar</span>
            <input class="input" type="password" name="p2" [(ngModel)]="pass2" required />
          </label>
          <div class="modal-acciones">
            <button type="button" class="btn" (click)="modalPassword.set(false)">Cancelar</button>
            <button class="btn btn-primario" type="submit">Guardar</button>
          </div>
        </form>
      </div>
    }
  `,
})
export class ShellComponent implements OnInit, OnDestroy {
  protected auth = inject(AuthService);
  protected alertas = inject(AlertasService);
  private toast = inject(ToastService);

  readonly menuAbierto = signal(false);
  readonly panelAlertas = signal(false);
  readonly modalPassword = signal(false);
  pass1 = '';
  pass2 = '';
  cant = cantidad;

  readonly menu: ItemMenu[] = [
    { ruta: '/venta', icono: '🧾', texto: 'Venta', soloAdmin: false },
    { ruta: '/ventas', icono: '📋', texto: 'Historial de ventas', soloAdmin: false },
    { ruta: '/productos', icono: '📦', texto: 'Productos / Almacén', soloAdmin: false },
    { ruta: '/compras', icono: '🛍️', texto: 'Compras', soloAdmin: true },
    { ruta: '/proveedores', icono: '🚚', texto: 'Proveedores', soloAdmin: true },    
    { ruta: '/codigos', icono: '🏷️', texto: 'Códigos de barras', soloAdmin: true },
    { ruta: '/reportes', icono: '📊', texto: 'Reportes', soloAdmin: true },
    { ruta: '/usuarios', icono: '👥', texto: 'Vendedores', soloAdmin: true },
  ];

  ngOnInit(): void {
    this.alertas.iniciar();
  }

  ngOnDestroy(): void {
    this.alertas.detener();
  }

  salir() {
    this.alertas.detener();
    this.auth.logout();
  }

  guardarPassword() {
    if (this.pass1.length < 6) {
      this.toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (this.pass1 !== this.pass2) {
      this.toast.error('Las contraseñas no coinciden');
      return;
    }
    this.auth.cambiarMiPassword(this.pass1).subscribe({
      next: () => {
        this.toast.ok('Contraseña actualizada');
        this.modalPassword.set(false);
        this.pass1 = this.pass2 = '';
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }
}
