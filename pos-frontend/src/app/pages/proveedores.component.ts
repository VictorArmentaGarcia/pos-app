import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { Proveedor, ProveedorRequest } from '../core/models';
import { ToastService } from '../core/toast.service';
import { mensajeError } from '../core/util';

function vacio(): ProveedorRequest {
  return {
    nombre: '',
    razonSocial: '',
    rfc: '',
    contacto: '',
    telefono: '',
    email: '',
    direccion: '',
    diasCredito: 0,
    notas: '',
  };
}

@Component({
  selector: 'app-proveedores',
  imports: [FormsModule],
  template: `
    <div class="pagina-encabezado">
      <h2>Proveedores</h2>
      <span class="espaciador"></span>
      <button class="btn btn-primario" (click)="nuevo()">＋ Nuevo proveedor</button>
    </div>

    <div class="card filtros">
      <label class="campo campo-ancho">
        <span>Buscar</span>
        <input class="input" [(ngModel)]="q" (keydown.enter)="cargar()" placeholder="Nombre, razón social o RFC" />
      </label>
      <label class="campo-check"><input type="checkbox" [(ngModel)]="inactivos" (ngModelChange)="cargar()" /> Incluir dados de baja</label>
      <button class="btn" (click)="cargar()">Buscar</button>
    </div>

    <div class="card">
      <div class="tabla-scroll">
        <table class="tabla">
          <thead>
            <tr><th>Proveedor</th><th>RFC</th><th>Contacto</th><th>Teléfono</th><th class="der">Crédito</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            @for (p of proveedores(); track p.id) {
              <tr [class.fila-inactiva]="!p.activo">
                <td>
                  <strong>{{ p.nombre }}</strong>
                  @if (p.razonSocial) { <div class="texto-suave"><small>{{ p.razonSocial }}</small></div> }
                </td>
                <td><code>{{ p.rfc ?? '—' }}</code></td>
                <td>{{ p.contacto ?? '' }}@if (p.email) { <div class="texto-suave"><small>{{ p.email }}</small></div> }</td>
                <td>{{ p.telefono ?? '' }}</td>
                <td class="der">{{ p.diasCredito > 0 ? p.diasCredito + ' días' : 'Contado' }}</td>
                <td><span class="badge" [class.badge-verde]="p.activo" [class.badge-rojo]="!p.activo">{{ p.activo ? 'Activo' : 'Baja' }}</span></td>
                <td class="acciones">
                  <button class="btn btn-sm" (click)="editar(p)">✏️ Editar</button>
                  <button class="btn btn-sm" [class.btn-peligro]="p.activo" (click)="alternar(p)">{{ p.activo ? 'Dar de baja' : 'Reactivar' }}</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="vacio">No hay proveedores registrados.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (formAbierto()) {
      <div class="modal-fondo" (click)="formAbierto.set(false)">
        <form class="modal" (click)="$event.stopPropagation()" (ngSubmit)="guardar()">
          <div class="modal-titulo">
            <h3>{{ editandoId() ? 'Editar proveedor' : 'Nuevo proveedor' }}</h3>
            <button type="button" class="btn-icono" (click)="formAbierto.set(false)">✕</button>
          </div>
          <div class="grid-2">
            <label class="campo"><span>Nombre comercial *</span><input class="input" name="nombre" [(ngModel)]="form.nombre" required maxlength="150" /></label>
            <label class="campo"><span>Razón social</span><input class="input" name="rs" [(ngModel)]="form.razonSocial" maxlength="200" /></label>
            <label class="campo"><span>RFC</span><input class="input" name="rfc" [(ngModel)]="form.rfc" maxlength="13" style="text-transform: uppercase" /></label>
            <label class="campo"><span>Días de crédito</span><input class="input" type="number" min="0" max="365" name="dc" [(ngModel)]="form.diasCredito" /></label>
            <label class="campo"><span>Contacto</span><input class="input" name="contacto" [(ngModel)]="form.contacto" maxlength="120" /></label>
            <label class="campo"><span>Teléfono</span><input class="input" type="tel" name="tel" [(ngModel)]="form.telefono" maxlength="30" /></label>
          </div>
          <label class="campo"><span>Correo</span><input class="input" type="email" name="email" [(ngModel)]="form.email" maxlength="120" /></label>
          <label class="campo"><span>Dirección</span><input class="input" name="dir" [(ngModel)]="form.direccion" maxlength="300" /></label>
          <label class="campo"><span>Notas</span><textarea class="input" rows="2" name="notas" [(ngModel)]="form.notas" maxlength="500"></textarea></label>
          <div class="modal-acciones">
            <button type="button" class="btn" (click)="formAbierto.set(false)">Cancelar</button>
            <button class="btn btn-primario" type="submit">Guardar</button>
          </div>
        </form>
      </div>
    }
  `,
})
export class ProveedoresComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  q = '';
  inactivos = false;
  form: ProveedorRequest = vacio();
  readonly proveedores = signal<Proveedor[]>([]);
  readonly formAbierto = signal(false);
  readonly editandoId = signal<number | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  cargar() {
    this.api.proveedores(this.q, this.inactivos).subscribe({
      next: (l) => this.proveedores.set(l),
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  nuevo() {
    this.form = vacio();
    this.editandoId.set(null);
    this.formAbierto.set(true);
  }

  editar(p: Proveedor) {
    this.form = {
      nombre: p.nombre,
      razonSocial: p.razonSocial,
      rfc: p.rfc,
      contacto: p.contacto,
      telefono: p.telefono,
      email: p.email,
      direccion: p.direccion,
      diasCredito: p.diasCredito,
      notas: p.notas,
    };
    this.editandoId.set(p.id);
    this.formAbierto.set(true);
  }

  guardar() {
    if (!this.form.nombre?.trim()) {
      this.toast.error('El nombre es obligatorio');
      return;
    }
    const body: ProveedorRequest = {
      ...this.form,
      rfc: this.form.rfc?.trim().toUpperCase() || null,
      email: this.form.email?.trim() || null,
    };
    const id = this.editandoId();
    (id ? this.api.actualizarProveedor(id, body) : this.api.crearProveedor(body)).subscribe({
      next: () => {
        this.toast.ok(id ? 'Proveedor actualizado' : 'Proveedor registrado');
        this.formAbierto.set(false);
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  alternar(p: Proveedor) {
    this.api.activarProveedor(p.id, !p.activo).subscribe({
      next: () => {
        this.toast.ok(p.activo ? 'Proveedor dado de baja' : 'Proveedor reactivado');
        this.cargar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }
}
