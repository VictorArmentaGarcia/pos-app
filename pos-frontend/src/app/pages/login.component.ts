import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { mensajeError } from '../core/util';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="login-fondo">
      <form class="login-card" (ngSubmit)="entrar()" #f="ngForm">
        <div class="login-logo">🛒</div>
        <h1>Punto de Venta</h1>
        <p class="texto-suave">Ingresa con tu usuario de vendedor</p>

        <label class="campo">
          <span>Usuario</span>
          <input class="input" name="username" [(ngModel)]="username" required autocomplete="username" autocapitalize="none" />
        </label>
        <label class="campo">
          <span>Contraseña</span>
          <input class="input" type="password" name="password" [(ngModel)]="password" required autocomplete="current-password" />
        </label>

        @if (error()) {
          <p class="texto-error">{{ error() }}</p>
        }

        <button class="btn btn-primario btn-bloque btn-grande" type="submit" [disabled]="cargando() || f.invalid">
          {{ cargando() ? 'Ingresando…' : 'Ingresar' }}
        </button>
      </form>
    </div>
  `,
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  username = '';
  password = '';
  readonly cargando = signal(false);
  readonly error = signal('');

  entrar() {
    this.error.set('');
    this.cargando.set(true);
    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => this.router.navigate(['/venta']),
      error: (e) => {
        this.error.set(mensajeError(e, 'No fue posible ingresar'));
        this.cargando.set(false);
      },
    });
  }
}
