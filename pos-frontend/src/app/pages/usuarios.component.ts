import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Usuario, UsuarioRequest } from '../core/models';
import { ToastService } from '../core/toast.service';
import { fechaHora, mensajeError } from '../core/util';

@Component({
  selector: 'app-usuarios',
  imports: [FormsModule],
  template: `
    <div class="pagina-encabezado">
      <h2>Vendedores y usuarios</h2>
      <span class="espaciador"></span>
      <button class="btn btn-primario" (click)="nuevo()">＋ Nuevo usuario</button>
    </div>

    <div class="card">
      <div class="tabla-scroll">
        <table class="tabla">
          <thead>
            <tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Alta</th><th></th></tr>
          </thead>
          <tbody>
            @for (u of usuarios(); track u.id) {
              <tr [class.fila-inactiva]="!u.activo">
                <td><strong>{{ u.nombreCompleto }}</strong></td>
                <td><code>{{ u.username }}</code></td>
                <td><span class="badge" [class.badge-azul]="u.rol === 'ADMIN'">{{ u.rol === 'ADMIN' ? 'Administrador' : 'Vendedor' }}</span></td>
                <td>
                  <span class="badge" [class.badge-verde]="u.activo" [class.badge-rojo]="!u.activo">{{ u.activo ? 'Activo' : 'Inactivo' }}</span>
                </td>
                <td>{{ fecha(u.fechaCreacion) }}</td>
                <td class="acciones">
                  <button class="btn btn-sm" (click)="editar(u)">✏️ Editar</button>
                  @if (u.id !== auth.usuario()?.id) {
                    <button class="btn btn-sm" [class.btn-peligro]="u.activo" (click)="alternar(u)">{{ u.activo ? 'Desactivar' : 'Activar' }}</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (formAbierto()) {
      <div class="modal-fondo" (click)="formAbierto.set(false)">
        <form class="modal modal-sm" (click)="$event.stopPropagation()" (ngSubmit)="guardar()">
          <div class="modal-titulo">
            <h3>{{ editandoId() ? 'Editar usuario' : 'Nuevo usuario' }}</h3>
            <button type="button" class="btn-icono" (click)="formAbierto.set(false)">✕</button>
          </div>
          <label class="campo"><span>Nombre completo</span><input class="input" name="nombre" [(ngModel)]="form.nombreCompleto" required /></label>
          <label class="campo">
            <span>Usuario para ingresar</span>
            <input class="input" name="username" [(ngModel)]="form.username" required autocapitalize="none" pattern="[a-zA-Z0-9._-]+" />
          </label>
          <label class="campo">
            <span>{{ editandoId() ? 'Nueva contraseña (vacío = no cambiar)' : 'Contraseña (mín. 6)' }}</span>
            <input class="input" type="password" name="password" [(ngModel)]="form.password" autocomplete="new-password" />
          </label>
          <label class="campo">
            <span>Rol</span>
            <select class="input" name="rol" [(ngModel)]="form.rol">
              <option value="VENDEDOR">Vendedor (solo vende y consulta)</option>
              <option value="ADMIN">Administrador (acceso total)</option>
            </select>
          </label>
          <label class="campo-check"><input type="checkbox" name="activo" [(ngModel)]="form.activo" /> Activo</label>
          <div class="modal-acciones">
            <button type="button" class="btn" (click)="formAbierto.set(false)">Cancelar</button>
            <button class="btn btn-primario" type="submit">Guardar</button>
          </div>
        </form>
      </div>
    }
  `,
})
export class UsuariosComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  protected auth = inject(AuthService);
  readonly fecha = fechaHora;

  readonly usuarios = signal<Usuario[]>([]);
  readonly formAbierto = signal(false);
  readonly editandoId = signal<number | null>(null);
  form: UsuarioRequest = this.vacio();

  ngOnInit(): void {
    this.cargar();
  }

  cargar() {
    this.api.usuarios().subscribe({
      next: (u) => this.usuarios.set(u),
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  nuevo() {
    this.form = this.vacio();
    this.editandoId.set(null);
    this.formAbierto.set(true);
  }

  editar(u: Usuario) {
    this.form = { username: u.username, nombreCompleto: u.nombreCompleto, rol: u.rol, activo: u.activo, password: '' };
    this.editandoId.set(u.id);
    this.formAbierto.set(true);
  }

  guardar() {
    const id = this.editandoId();
    if (!id && (this.form.password ?? '').length < 6) {
      this.toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    const body: UsuarioRequest = { ...this.form, username: this.form.username.trim(), password: this.form.password || undefined };
    const peticion = id ? this.api.actualizarUsuario(id, body) : this.api.crearUsuario(body);
    peticion.subscribe({
      next: () => {
        this.toast.ok(id ? 'Usuario actualizado' : 'Usuario creado. Ya puede ingresar con sus credenciales.');
        this.formAbierto.set(false);
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  alternar(u: Usuario) {
    this.api.activarUsuario(u.id, !u.activo).subscribe({
      next: () => {
        this.toast.ok(u.activo ? 'Usuario desactivado' : 'Usuario activado');
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  private vacio(): UsuarioRequest {
    return { username: '', password: '', nombreCompleto: '', rol: 'VENDEDOR', activo: true };
  }
}
